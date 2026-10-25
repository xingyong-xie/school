"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type {
  CareMood,
  MealIntakeStatus,
  MealType,
  NapStatus,
} from "@prisma/client";
import { ApiError } from "@/lib/api";
import {
  CARE_MOODS,
  MEAL_INTAKE_OPTIONS,
  MEAL_TYPE_LABELS,
  MEAL_TYPES,
  NAP_STATUSES,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { readPhotoInputs } from "@/lib/diary";
import { isValidDateString } from "@/lib/format";
import { int, str, withError, withSuccess } from "@/lib/forms";
import {
  requireStaff,
  teacherCanAccessClass,
} from "@/lib/guards";
import { MAX_MENU_PHOTOS } from "@/lib/meals";
import {
  deleteMealMenu,
  saveClassCare,
  saveMealMenu,
  type CareRowInput,
} from "@/lib/services/meals";

function backPath(formData: FormData): string {
  const classId = int(formData, "classId");
  const date = str(formData, "date");
  const params = new URLSearchParams();
  if (classId) params.set("classId", String(classId));
  if (date) params.set("date", date);
  return `/meals${params.size ? `?${params.toString()}` : ""}`;
}

function mealTypeField(formData: FormData): MealType | null {
  const raw = str(formData, "mealType");
  return MEAL_TYPES.includes(raw as MealType) ? (raw as MealType) : null;
}

async function assertTeacherClass(
  user: Awaited<ReturnType<typeof requireStaff>>,
  classId: number,
  back: string,
): Promise<void> {
  if (
    user.role === "TEACHER" &&
    !(await teacherCanAccessClass(user.id, classId))
  ) {
    redirect(withError(back, "只能操作自己负责班级的三餐记录"));
  }
}

export async function saveMenu(formData: FormData): Promise<void> {
  const user = await requireStaff();
  const back = backPath(formData);
  const classId = int(formData, "classId");
  const date = str(formData, "date");
  const mealType = mealTypeField(formData);
  const content = str(formData, "content");

  if (!classId) redirect(withError(back, "请选择班级"));
  if (!isValidDateString(date)) redirect(withError(back, "请选择有效日期"));
  if (!mealType) redirect(withError(back, "请选择餐次"));
  await assertTeacherClass(user, classId, back);

  const removeIds = new Set(
    formData
      .getAll("removePhotoIds")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0),
  );
  const keepPhotoIds = formData
    .getAll("keepPhotoIds")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0)
    .filter((value) => !removeIds.has(value));

  const photoResult = await readPhotoInputs(formData, {
    maxPhotos: MAX_MENU_PHOTOS,
  });
  if (!photoResult.ok) redirect(withError(back, photoResult.error));

  try {
    await saveMealMenu({
      user,
      classId,
      date,
      mealType,
      content,
      keepPhotoIds,
      newPhotos: photoResult.photos,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      redirect(withError(back, error.message));
    }
    throw error;
  }

  revalidatePath("/meals");
  revalidatePath("/");
  redirect(withSuccess(back, `${MEAL_TYPE_LABELS[mealType]}菜单已保存`));
}

export async function clearMenu(formData: FormData): Promise<void> {
  const user = await requireStaff();
  const back = backPath(formData);
  const classId = int(formData, "classId");
  const date = str(formData, "date");
  const mealType = mealTypeField(formData);

  if (!classId) redirect(withError(back, "请选择班级"));
  if (!isValidDateString(date)) redirect(withError(back, "请选择有效日期"));
  if (!mealType) redirect(withError(back, "请选择餐次"));
  await assertTeacherClass(user, classId, back);

  try {
    await deleteMealMenu({ user, classId, date, mealType });
  } catch (error) {
    if (error instanceof ApiError) {
      redirect(withError(back, error.message));
    }
    throw error;
  }

  revalidatePath("/meals");
  revalidatePath("/");
  redirect(withSuccess(back, `${MEAL_TYPE_LABELS[mealType]}菜单已清空`));
}

function enumOrNull<T extends string>(
  formData: FormData,
  key: string,
  allowed: readonly T[],
): T | null {
  const raw = str(formData, key);
  if (!raw) return null;
  return allowed.includes(raw as T) ? (raw as T) : (raw as T);
}

function numberOrNull(formData: FormData, key: string): number | null {
  const raw = str(formData, key);
  if (!raw) return null;
  return Number(raw);
}

export async function saveCare(formData: FormData): Promise<void> {
  const user = await requireStaff();
  const back = backPath(formData);
  const classId = int(formData, "classId");
  const date = str(formData, "date");

  if (!classId) redirect(withError(back, "请选择班级"));
  if (!isValidDateString(date)) redirect(withError(back, "请选择有效日期"));
  await assertTeacherClass(user, classId, back);

  const [active, existing] = await Promise.all([
    prisma.student.findMany({
      where: { classId, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.dailyCareRecord.findMany({
      where: { classId, date },
      select: { studentId: true },
    }),
  ]);
  const studentIds = Array.from(
    new Set([
      ...active.map((student) => student.id),
      ...existing.map((record) => record.studentId),
    ]),
  );

  const rows: CareRowInput[] = studentIds.map((studentId) => ({
    studentId,
    breakfast: enumOrNull<MealIntakeStatus>(
      formData,
      `breakfast_${studentId}`,
      MEAL_INTAKE_OPTIONS,
    ),
    lunch: enumOrNull<MealIntakeStatus>(
      formData,
      `lunch_${studentId}`,
      MEAL_INTAKE_OPTIONS,
    ),
    dinner: enumOrNull<MealIntakeStatus>(
      formData,
      `dinner_${studentId}`,
      MEAL_INTAKE_OPTIONS,
    ),
    snack: enumOrNull<MealIntakeStatus>(
      formData,
      `snack_${studentId}`,
      MEAL_INTAKE_OPTIONS,
    ),
    waterCups: numberOrNull(formData, `waterCups_${studentId}`),
    napStatus: enumOrNull<NapStatus>(
      formData,
      `napStatus_${studentId}`,
      NAP_STATUSES,
    ),
    napNote: str(formData, `napNote_${studentId}`) || null,
    toiletCount: numberOrNull(formData, `toiletCount_${studentId}`),
    mood: enumOrNull<CareMood>(
      formData,
      `mood_${studentId}`,
      CARE_MOODS,
    ),
    note: str(formData, `note_${studentId}`) || null,
  }));

  let saved = 0;
  try {
    saved = await saveClassCare({
      user,
      classId,
      date,
      rows,
      recordedById: user.id,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      redirect(withError(back, error.message));
    }
    throw error;
  }

  revalidatePath("/meals");
  revalidatePath("/");
  redirect(withSuccess(back, `生活记录已保存（${saved} 名幼儿）`));
}
