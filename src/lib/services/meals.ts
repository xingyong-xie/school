import "server-only";

import type {
  CareMood,
  MealIntakeStatus,
  MealType,
  NapStatus,
} from "@prisma/client";
import { ApiError } from "@/lib/api";
import { signMediaToken, type SessionUser } from "@/lib/auth";
import { appPath } from "@/lib/base-path";
import {
  CARE_MOODS,
  MEAL_INTAKE_OPTIONS,
  MEAL_TYPES,
  NAP_STATUSES,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { isValidDateString } from "@/lib/format";
import { teacherCanAccessClass, teacherCanAccessStudent } from "@/lib/guards";
import type { PhotoInput } from "@/lib/diary";
import {
  MAX_CARE_NOTE,
  MAX_CARE_ROWS,
  MAX_MENU_CONTENT,
  MAX_MENU_PHOTOS,
  MAX_NAP_NOTE,
  MAX_TOILET_COUNT,
  MAX_WATER_CUPS,
  careView,
  menuView,
  type CareView,
  type MenuView,
} from "@/lib/meals";

const menuInclude = {
  updatedBy: { select: { name: true } },
  photos: {
    select: { id: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
} as const;

const careInclude = {
  recordedBy: { select: { name: true } },
} as const;

export type MenuSlots = Record<MealType, MenuView | null>;

export type CareRowInput = {
  studentId: number;
  breakfast: MealIntakeStatus | null;
  lunch: MealIntakeStatus | null;
  dinner: MealIntakeStatus | null;
  snack: MealIntakeStatus | null;
  waterCups: number | null;
  napStatus: NapStatus | null;
  napNote: string | null;
  toiletCount: number | null;
  mood: CareMood | null;
  note: string | null;
};

export type ClassDayView = {
  meals: MenuSlots;
  students: {
    id: number;
    name: string;
    studentNo: string;
    classId: number | null;
    record: CareView | null;
  }[];
  summary: { total: number; recorded: number; unrecorded: number };
};

function emptyMenuSlots(): MenuSlots {
  return { BREAKFAST: null, LUNCH: null, DINNER: null, SNACK: null };
}

function assertDate(date: string): void {
  if (!isValidDateString(date)) {
    throw new ApiError("VALIDATION", "日期无效，请重新选择", 400);
  }
}

function assertMealType(mealType: string): asserts mealType is MealType {
  if (!MEAL_TYPES.includes(mealType as MealType)) {
    throw new ApiError("VALIDATION", "餐次无效", 400);
  }
}

async function assertStaffClass(
  user: SessionUser,
  classId: number,
  action: string,
): Promise<void> {
  if (user.role === "ADMIN") return;
  if (user.role !== "TEACHER") {
    throw new ApiError("FORBIDDEN", "只有教师或管理员可以操作", 403);
  }
  if (!(await teacherCanAccessClass(user.id, classId))) {
    throw new ApiError("FORBIDDEN", `无权${action}该班级`, 403);
  }
}

async function loadMenuSlots(
  classId: number,
  date: string,
  mediaToken: string,
): Promise<MenuSlots> {
  const menus = await prisma.mealMenu.findMany({
    where: { classId, date },
    include: menuInclude,
    orderBy: { mealType: "asc" },
  });
  const slots = emptyMenuSlots();
  for (const menu of menus) {
    slots[menu.mealType] = menuView(menu, mediaToken);
  }
  return slots;
}

async function loadCareRoster(
  classId: number,
  date: string,
): Promise<{
  students: ClassDayView["students"];
  summary: ClassDayView["summary"];
}> {
  const records = await prisma.dailyCareRecord.findMany({
    where: { classId, date },
    include: careInclude,
  });
  const recordByStudent = new Map(
    records.map((record) => [record.studentId, record]),
  );
  const active = await prisma.student.findMany({
    where: { classId, status: "ACTIVE" },
    select: { id: true, name: true, studentNo: true, classId: true },
    orderBy: { studentNo: "asc" },
  });
  const activeIds = new Set(active.map((student) => student.id));
  const extraIds = records
    .map((record) => record.studentId)
    .filter((id) => !activeIds.has(id));
  const extras = extraIds.length
    ? await prisma.student.findMany({
        where: { id: { in: extraIds } },
        select: { id: true, name: true, studentNo: true, classId: true },
      })
    : [];
  const students = [...active, ...extras].sort((a, b) =>
    a.studentNo.localeCompare(b.studentNo),
  );

  return {
    students: students.map((student) => {
      const record = recordByStudent.get(student.id);
      return { ...student, record: record ? careView(record) : null };
    }),
    summary: {
      total: students.length,
      recorded: records.length,
      unrecorded: Math.max(0, students.length - records.length),
    },
  };
}

/** 读取某班某天的菜单、花名册和生活记录（管理员/本班教师）。 */
export async function loadClassDay(input: {
  user: SessionUser;
  classId: number;
  date: string;
}): Promise<ClassDayView> {
  const { user, classId, date } = input;
  assertDate(date);
  await assertStaffClass(user, classId, "查看");

  const mediaToken = signMediaToken(user);
  const [meals, care] = await Promise.all([
    loadMenuSlots(classId, date, mediaToken),
    loadCareRoster(classId, date),
  ]);
  return { meals, ...care };
}

/** 保存一餐菜单；内容为空且没有照片时删除该餐。 */
export async function saveMealMenu(input: {
  user: SessionUser;
  classId: number;
  date: string;
  mealType: MealType;
  content: string;
  keepPhotoIds: number[];
  newPhotos: PhotoInput[];
}): Promise<MenuView | null> {
  const { user, classId, date, mealType, newPhotos } = input;
  assertDate(date);
  assertMealType(mealType);
  await assertStaffClass(user, classId, "编辑");

  const content = input.content.trim();
  if (content.length > MAX_MENU_CONTENT) {
    throw new ApiError(
      "VALIDATION",
      `菜单内容不能超过 ${MAX_MENU_CONTENT} 个字符`,
      400,
    );
  }

  const keepPhotoIds = Array.from(
    new Set(
      input.keepPhotoIds.filter(
        (id) => Number.isInteger(id) && id > 0,
      ),
    ),
  );

  const existing = await prisma.mealMenu.findUnique({
    where: { classId_date_mealType: { classId, date, mealType } },
    include: { photos: { select: { id: true } } },
  });
  const ownedIds = new Set(
    (existing?.photos ?? []).map((photo) => photo.id),
  );
  for (const photoId of keepPhotoIds) {
    if (!ownedIds.has(photoId)) {
      throw new ApiError("VALIDATION", "照片不存在或已删除", 400);
    }
  }

  const totalPhotos = keepPhotoIds.length + newPhotos.length;
  if (totalPhotos > MAX_MENU_PHOTOS) {
    throw new ApiError(
      "VALIDATION",
      `每餐最多上传 ${MAX_MENU_PHOTOS} 张照片`,
      400,
    );
  }

  if (!content && totalPhotos === 0) {
    if (existing) {
      await prisma.mealMenu.delete({ where: { id: existing.id } });
    }
    return null;
  }

  const menuId = await prisma.$transaction(async (tx) => {
    const menu = await tx.mealMenu.upsert({
      where: { classId_date_mealType: { classId, date, mealType } },
      create: {
        classId,
        date,
        mealType,
        content: content || null,
        updatedById: user.id,
      },
      update: { content: content || null, updatedById: user.id },
    });

    await tx.mealMenuPhoto.deleteMany({
      where: {
        menuId: menu.id,
        ...(keepPhotoIds.length ? { id: { notIn: keepPhotoIds } } : {}),
      },
    });

    for (let index = 0; index < keepPhotoIds.length; index += 1) {
      await tx.mealMenuPhoto.update({
        where: { id: keepPhotoIds[index] },
        data: { sortOrder: index },
      });
    }

    if (newPhotos.length) {
      await tx.mealMenuPhoto.createMany({
        data: newPhotos.map((photo, index) => ({
          menuId: menu.id,
          data: photo.data,
          mimeType: photo.mimeType,
          size: photo.size,
          sortOrder: keepPhotoIds.length + index,
        })),
      });
    }

    return menu.id;
  });

  const saved = await prisma.mealMenu.findUnique({
    where: { id: menuId },
    include: menuInclude,
  });
  if (!saved) throw new ApiError("NOT_FOUND", "菜单不存在", 404);
  return menuView(saved, signMediaToken(user));
}

/** 向某餐追加一张照片；菜单不存在时自动创建空菜单。 */
export async function addMealMenuPhoto(input: {
  user: SessionUser;
  classId: number;
  date: string;
  mealType: MealType;
  photo: PhotoInput;
}): Promise<{ id: number; sortOrder: number; url: string }> {
  const { user, classId, date, mealType, photo } = input;
  assertDate(date);
  assertMealType(mealType);
  await assertStaffClass(user, classId, "编辑");

  const result = await prisma.$transaction(async (tx) => {
    const menu = await tx.mealMenu.upsert({
      where: { classId_date_mealType: { classId, date, mealType } },
      create: {
        classId,
        date,
        mealType,
        content: null,
        updatedById: user.id,
      },
      update: { updatedById: user.id },
    });
    const photos = await tx.mealMenuPhoto.findMany({
      where: { menuId: menu.id },
      select: { sortOrder: true },
      orderBy: { sortOrder: "desc" },
    });
    if (photos.length >= MAX_MENU_PHOTOS) {
      throw new ApiError(
        "CONFLICT",
        `每餐最多上传 ${MAX_MENU_PHOTOS} 张照片`,
        409,
      );
    }
    const sortOrder = (photos[0]?.sortOrder ?? -1) + 1;
    const created = await tx.mealMenuPhoto.create({
      data: {
        menuId: menu.id,
        data: photo.data,
        mimeType: photo.mimeType,
        size: photo.size,
        sortOrder,
      },
    });
    return created;
  });

  const mediaToken = signMediaToken(user);
  return {
    id: result.id,
    sortOrder: result.sortOrder,
    url: appPath(`/api/meal-photos/${result.id}?mt=${encodeURIComponent(mediaToken)}`),
  };
}

/** 删除菜单照片并重排剩余顺序。 */
export async function removeMealMenuPhoto(input: {
  user: SessionUser;
  photoId: number;
}): Promise<{ remaining: number }> {
  const photo = await prisma.mealMenuPhoto.findUnique({
    where: { id: input.photoId },
    select: { id: true, menuId: true, menu: { select: { classId: true } } },
  });
  if (!photo) throw new ApiError("NOT_FOUND", "照片不存在", 404);
  await assertStaffClass(input.user, photo.menu.classId, "编辑");

  const photos = await prisma.mealMenuPhoto.findMany({
    where: { menuId: photo.menuId },
    select: { id: true },
    orderBy: { sortOrder: "asc" },
  });
  const remaining = photos.filter((item) => item.id !== photo.id);

  await prisma.$transaction([
    prisma.mealMenuPhoto.delete({ where: { id: photo.id } }),
    ...remaining.map((item, index) =>
      prisma.mealMenuPhoto.update({
        where: { id: item.id },
        data: { sortOrder: index },
      }),
    ),
  ]);

  return { remaining: remaining.length };
}

/** 清空某一餐（照片级联删除）。 */
export async function deleteMealMenu(input: {
  user: SessionUser;
  classId: number;
  date: string;
  mealType: MealType;
}): Promise<void> {
  assertDate(input.date);
  assertMealType(input.mealType);
  await assertStaffClass(input.user, input.classId, "编辑");
  await prisma.mealMenu.deleteMany({
    where: {
      classId: input.classId,
      date: input.date,
      mealType: input.mealType,
    },
  });
}

function toStatus(
  value: MealIntakeStatus | null,
  label: string,
): MealIntakeStatus | null {
  if (value === null) return null;
  if (!MEAL_INTAKE_OPTIONS.includes(value)) {
    throw new ApiError("VALIDATION", `${label}状态无效`, 400);
  }
  return value;
}

function toNapStatus(
  value: NapStatus | null,
): NapStatus | null {
  if (value === null) return null;
  if (!NAP_STATUSES.includes(value)) {
    throw new ApiError("VALIDATION", "午睡状态无效", 400);
  }
  return value;
}

function toMood(value: CareMood | null): CareMood | null {
  if (value === null) return null;
  if (!CARE_MOODS.includes(value)) {
    throw new ApiError("VALIDATION", "情绪状态无效", 400);
  }
  return value;
}

function toCount(
  value: number | null,
  max: number,
  label: string,
): number | null {
  if (value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new ApiError("VALIDATION", `${label}应在 0-${max} 之间`, 400);
  }
  return value;
}

function normalizeNote(
  value: string | null,
  max: number,
  label: string,
): string | null {
  const text = value?.trim() ?? "";
  if (text.length > max) {
    throw new ApiError("VALIDATION", `${label}不能超过 ${max} 个字符`, 400);
  }
  return text || null;
}

function isCareRowEmpty(row: CareRowInput): boolean {
  return (
    row.breakfast === null &&
    row.lunch === null &&
    row.dinner === null &&
    row.snack === null &&
    row.waterCups === null &&
    row.napStatus === null &&
    row.napNote === null &&
    row.toiletCount === null &&
    row.mood === null &&
    row.note === null
  );
}

/** 批量保存某班某天的生活记录；全空行会删除已有记录。 */
export async function saveClassCare(input: {
  user: SessionUser;
  classId: number;
  date: string;
  rows: CareRowInput[];
  recordedById: number;
}): Promise<number> {
  const { user, classId, date, rows, recordedById } = input;
  assertDate(date);
  await assertStaffClass(user, classId, "登记");

  if (rows.length === 0) {
    throw new ApiError("VALIDATION", "没有可保存的生活记录", 400);
  }
  if (rows.length > MAX_CARE_ROWS) {
    throw new ApiError(
      "VALIDATION",
      `一次最多保存 ${MAX_CARE_ROWS} 条生活记录`,
      400,
    );
  }

  const seen = new Set<number>();
  const normalized: CareRowInput[] = rows.map((row) => {
    if (!Number.isInteger(row.studentId) || row.studentId <= 0) {
      throw new ApiError("VALIDATION", "幼儿 ID 无效", 400);
    }
    if (seen.has(row.studentId)) {
      throw new ApiError("VALIDATION", "生活记录中存在重复幼儿", 400);
    }
    seen.add(row.studentId);
    return {
      studentId: row.studentId,
      breakfast: toStatus(row.breakfast, "早餐"),
      lunch: toStatus(row.lunch, "午餐"),
      dinner: toStatus(row.dinner, "晚餐"),
      snack: toStatus(row.snack, "点心"),
      waterCups: toCount(row.waterCups, MAX_WATER_CUPS, "饮水杯数"),
      napStatus: toNapStatus(row.napStatus),
      napNote: normalizeNote(row.napNote, MAX_NAP_NOTE, "午睡备注"),
      toiletCount: toCount(row.toiletCount, MAX_TOILET_COUNT, "如厕次数"),
      mood: toMood(row.mood),
      note: normalizeNote(row.note, MAX_CARE_NOTE, "生活备注"),
    };
  });

  const [active, existingRecords] = await Promise.all([
    prisma.student.findMany({
      where: { classId, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.dailyCareRecord.findMany({
      where: { classId, date },
      select: { studentId: true },
    }),
  ]);
  const allowed = new Set([
    ...active.map((student) => student.id),
    ...existingRecords.map((record) => record.studentId),
  ]);
  for (const row of normalized) {
    if (!allowed.has(row.studentId)) {
      throw new ApiError(
        "VALIDATION",
        "生活记录中包含非本班在园幼儿",
        400,
      );
    }
  }

  let saved = 0;
  const operations = normalized.map((row) => {
    if (isCareRowEmpty(row)) {
      return prisma.dailyCareRecord.deleteMany({
        where: { studentId: row.studentId, date, classId },
      });
    }
    saved += 1;
    const data = {
      classId,
      breakfast: row.breakfast,
      lunch: row.lunch,
      dinner: row.dinner,
      snack: row.snack,
      waterCups: row.waterCups,
      napStatus: row.napStatus,
      napNote: row.napNote,
      toiletCount: row.toiletCount,
      mood: row.mood,
      note: row.note,
      recordedById,
    };
    return prisma.dailyCareRecord.upsert({
      where: {
        studentId_date: { studentId: row.studentId, date },
      },
      create: { studentId: row.studentId, date, ...data },
      update: data,
    });
  });

  await prisma.$transaction(operations);
  return saved;
}

/** 家长/教师读取某个孩子某天的菜单与生活记录。 */
export async function loadChildDay(input: {
  user: SessionUser;
  studentId: number;
  date: string;
}): Promise<{
  date: string;
  child: {
    id: number;
    name: string;
    classId: number | null;
    className: string | null;
  };
  menu: {
    classId: number;
    className: string | null;
    meals: MenuSlots;
  } | null;
  record: CareView | null;
}> {
  const { user, studentId, date } = input;
  assertDate(date);

  if (user.role === "PARENT") {
    const owned = await prisma.student.findFirst({
      where: { id: studentId, parentId: user.id },
      select: { id: true },
    });
    if (!owned) throw new ApiError("NOT_FOUND", "孩子档案不存在", 404);
  } else if (user.role === "TEACHER") {
    if (!(await teacherCanAccessStudent(user.id, studentId))) {
      throw new ApiError("FORBIDDEN", "无权查看该幼儿", 403);
    }
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      classId: true,
      class: { select: { id: true, name: true } },
    },
  });
  if (!student) throw new ApiError("NOT_FOUND", "孩子档案不存在", 404);

  const mediaToken = signMediaToken(user);
  const [record, meals] = await Promise.all([
    prisma.dailyCareRecord.findUnique({
      where: { studentId_date: { studentId, date } },
      include: careInclude,
    }),
    student.classId
      ? loadMenuSlots(student.classId, date, mediaToken)
      : Promise.resolve(emptyMenuSlots()),
  ]);

  return {
    date,
    child: {
      id: student.id,
      name: student.name,
      classId: student.classId,
      className: student.class?.name ?? null,
    },
    menu: student.classId
      ? {
          classId: student.classId,
          className: student.class?.name ?? null,
          meals,
        }
      : null,
    record: record ? careView(record) : null,
  };
}
