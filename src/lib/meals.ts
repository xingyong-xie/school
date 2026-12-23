import "server-only";

import type {
  CareMood,
  MealIntakeStatus,
  MealType,
  NapStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { appPath } from "@/lib/base-path";
import {
  CARE_MOOD_LABELS,
  MEAL_INTAKE_LABELS,
  MEAL_TYPE_LABELS,
  NAP_STATUS_LABELS,
  categoryTone,
} from "@/lib/constants";

export const MAX_MENU_PHOTOS = 3;
export const MAX_MENU_CONTENT = 500;
export const MAX_NAP_NOTE = 100;
export const MAX_CARE_NOTE = 500;
export const MAX_WATER_CUPS = 20;
export const MAX_TOILET_COUNT = 20;
export const MAX_CARE_ROWS = 200;

export type MenuViewInput = {
  id: number;
  mealType: MealType;
  content: string | null;
  updatedAt: Date;
  updatedBy: { name: string } | null;
  photos: { id: number; sortOrder: number }[];
};

export type CareRecordInput = {
  id: number;
  studentId: number;
  date: string;
  classId: number | null;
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
  recordedBy: { name: string } | null;
  updatedAt: Date;
};

export type MenuView = {
  id: number;
  mealType: MealType;
  mealTypeLabel: string;
  content: string | null;
  photos: { id: number; sortOrder: number; url: string }[];
  updatedAt: string;
  updatedByName: string | null;
};

export type CareView = {
  id: number;
  studentId: number;
  date: string;
  classId: number | null;
  breakfast: MealIntakeStatus | null;
  breakfastLabel: string | null;
  breakfastTone: string;
  lunch: MealIntakeStatus | null;
  lunchLabel: string | null;
  lunchTone: string;
  dinner: MealIntakeStatus | null;
  dinnerLabel: string | null;
  dinnerTone: string;
  snack: MealIntakeStatus | null;
  snackLabel: string | null;
  snackTone: string;
  waterCups: number | null;
  napStatus: NapStatus | null;
  napStatusLabel: string | null;
  napTone: string;
  napNote: string | null;
  toiletCount: number | null;
  mood: CareMood | null;
  moodLabel: string | null;
  moodTone: string;
  note: string | null;
  recordedByName: string | null;
  updatedAt: string;
};

/** 图片地址：附带短时媒体令牌，供 Web <img> 与小程序 <image> 使用。 */
export function menuMediaUrl(photoId: number, mediaToken: string): string {
  return appPath(`/api/meal-photos/${photoId}?mt=${encodeURIComponent(mediaToken)}`);
}

export function menuView(menu: MenuViewInput, mediaToken: string): MenuView {
  return {
    id: menu.id,
    mealType: menu.mealType,
    mealTypeLabel: MEAL_TYPE_LABELS[menu.mealType],
    content: menu.content,
    photos: menu.photos.map((photo) => ({
      id: photo.id,
      sortOrder: photo.sortOrder,
      url: menuMediaUrl(photo.id, mediaToken),
    })),
    updatedAt: menu.updatedAt.toISOString(),
    updatedByName: menu.updatedBy?.name ?? null,
  };
}

export function careView(record: CareRecordInput): CareView {
  return {
    id: record.id,
    studentId: record.studentId,
    date: record.date,
    classId: record.classId,
    breakfast: record.breakfast,
    breakfastLabel: record.breakfast
      ? MEAL_INTAKE_LABELS[record.breakfast]
      : null,
    breakfastTone: record.breakfast ? categoryTone(record.breakfast) : "gray",
    lunch: record.lunch,
    lunchLabel: record.lunch ? MEAL_INTAKE_LABELS[record.lunch] : null,
    lunchTone: record.lunch ? categoryTone(record.lunch) : "gray",
    dinner: record.dinner,
    dinnerLabel: record.dinner ? MEAL_INTAKE_LABELS[record.dinner] : null,
    dinnerTone: record.dinner ? categoryTone(record.dinner) : "gray",
    snack: record.snack,
    snackLabel: record.snack ? MEAL_INTAKE_LABELS[record.snack] : null,
    snackTone: record.snack ? categoryTone(record.snack) : "gray",
    waterCups: record.waterCups,
    napStatus: record.napStatus,
    napStatusLabel: record.napStatus
      ? NAP_STATUS_LABELS[record.napStatus]
      : null,
    napTone: record.napStatus ? categoryTone(record.napStatus) : "gray",
    napNote: record.napNote,
    toiletCount: record.toiletCount,
    mood: record.mood,
    moodLabel: record.mood ? CARE_MOOD_LABELS[record.mood] : null,
    moodTone: record.mood ? categoryTone(record.mood) : "gray",
    note: record.note,
    recordedByName: record.recordedBy?.name ?? null,
    updatedAt: record.updatedAt.toISOString(),
  };
}

/** 家长是否可以查看某个班级的菜单。 */
export async function classVisibleToParent(
  userId: number,
  classId: number,
): Promise<boolean> {
  const count = await prisma.student.count({
    where: { parentId: userId, classId },
  });
  return count > 0;
}
