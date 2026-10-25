import {
  ApiError,
  dateField,
  handle,
  idField,
  readJson,
  requireTeacher,
  requireTeacherClass,
} from "@/lib/api";
import { decodeImageBase64 } from "@/lib/diary";
import { ok } from "@/lib/json";
import { addMealMenuPhoto } from "@/lib/services/meals";
import { mealTypeField } from "../../_utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PHOTO_BODY_BYTES = 3 * 1024 * 1024;

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const body = await readJson(request, { maxBytes: MAX_PHOTO_BODY_BYTES });

    const classId = await requireTeacherClass(user, idField(body, "classId"));
    const date = dateField(body, "date");
    const mealType = mealTypeField(body);
    const decoded = decodeImageBase64(body.dataBase64);
    if (!decoded.ok) {
      throw new ApiError("VALIDATION", decoded.error, 400);
    }

    const photo = await addMealMenuPhoto({
      user,
      classId,
      date,
      mealType,
      photo: decoded.photo,
    });

    return ok({ photo }, 201);
  });
}
