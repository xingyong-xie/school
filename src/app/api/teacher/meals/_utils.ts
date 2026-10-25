import { ApiError } from "@/lib/api";
import { MEAL_TYPES } from "@/lib/constants";
import type { MealType } from "@prisma/client";

export function mealTypeField(body: Record<string, unknown>): MealType {
  const raw = body.mealType;
  if (typeof raw !== "string" || !MEAL_TYPES.includes(raw as MealType)) {
    throw new ApiError("VALIDATION", "餐次无效", 400);
  }
  return raw as MealType;
}

export function optionalEnumField<T extends string>(
  body: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  message: string,
): T | null {
  const raw = body[key];
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string" || !allowed.includes(raw as T)) {
    throw new ApiError("VALIDATION", message, 400);
  }
  return raw as T;
}

export function intOrNull(
  body: Record<string, unknown>,
  key: string,
  max: number,
  message: string,
): number | null {
  const raw = body[key];
  if (raw === undefined || raw === null || raw === "") return null;
  const value =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw)
        : NaN;
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new ApiError("VALIDATION", message, 400);
  }
  return value;
}

export function optionalText(
  body: Record<string, unknown>,
  key: string,
  max: number,
  message: string,
): string | null {
  const raw = body[key];
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== "string") {
    throw new ApiError("VALIDATION", message, 400);
  }
  const value = raw.trim();
  if (!value) return null;
  if (value.length > max) {
    throw new ApiError("VALIDATION", message, 400);
  }
  return value;
}

export function idArrayField(
  body: Record<string, unknown>,
  key: string,
): number[] {
  const raw = body[key];
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new ApiError("VALIDATION", "照片参数无效", 400);
  }
  const ids = raw.map((item) => {
    const value =
      typeof item === "number"
        ? item
        : typeof item === "string"
          ? Number(item)
          : NaN;
    return value;
  });
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new ApiError("VALIDATION", "照片参数无效", 400);
  }
  return Array.from(new Set(ids));
}
