import {
  ApiError,
  dateField,
  handle,
  idField,
  readJson,
  requireTeacher,
  requireTeacherClass,
} from "@/lib/api";
import {
  CARE_MOODS,
  MEAL_INTAKE_OPTIONS,
  NAP_STATUSES,
} from "@/lib/constants";
import { ok } from "@/lib/json";
import {
  saveClassCare,
  type CareRowInput,
} from "@/lib/services/meals";
import {
  intOrNull,
  optionalEnumField,
  optionalText,
} from "../_utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CARE_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const body = await readJson(request, { maxBytes: MAX_CARE_BODY_BYTES });

    const classId = await requireTeacherClass(user, idField(body, "classId"));
    const date = dateField(body, "date");

    const rawRows = body.rows;
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      throw new ApiError("VALIDATION", "请至少提交一条生活记录", 400);
    }

    const rows: CareRowInput[] = rawRows.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new ApiError("VALIDATION", "生活记录格式不正确", 400);
      }
      const row = item as Record<string, unknown>;
      return {
        studentId: idField(row, "studentId"),
        breakfast: optionalEnumField(
          row,
          "breakfast",
          MEAL_INTAKE_OPTIONS,
          "早餐状态无效",
        ),
        lunch: optionalEnumField(
          row,
          "lunch",
          MEAL_INTAKE_OPTIONS,
          "午餐状态无效",
        ),
        dinner: optionalEnumField(
          row,
          "dinner",
          MEAL_INTAKE_OPTIONS,
          "晚餐状态无效",
        ),
        snack: optionalEnumField(
          row,
          "snack",
          MEAL_INTAKE_OPTIONS,
          "点心状态无效",
        ),
        waterCups: intOrNull(row, "waterCups", 20, "饮水杯数应在 0-20 之间"),
        napStatus: optionalEnumField(
          row,
          "napStatus",
          NAP_STATUSES,
          "午睡状态无效",
        ),
        napNote: optionalText(row, "napNote", 100, "午睡备注不能超过 100 个字符"),
        toiletCount: intOrNull(row, "toiletCount", 20, "如厕次数应在 0-20 之间"),
        mood: optionalEnumField(row, "mood", CARE_MOODS, "情绪状态无效"),
        note: optionalText(row, "note", 500, "生活备注不能超过 500 个字符"),
      };
    });

    const saved = await saveClassCare({
      user,
      classId,
      date,
      rows,
      recordedById: user.id,
    });

    return ok({ saved, classId, date });
  });
}
