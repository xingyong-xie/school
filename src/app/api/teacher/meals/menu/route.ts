import {
  dateField,
  handle,
  idField,
  readJson,
  requireTeacher,
  requireTeacherClass,
  stringField,
} from "@/lib/api";
import { ok } from "@/lib/json";
import { saveMealMenu } from "@/lib/services/meals";
import { idArrayField, mealTypeField } from "../_utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const body = await readJson(request);

    const classId = await requireTeacherClass(user, idField(body, "classId"));
    const date = dateField(body, "date");
    const mealType = mealTypeField(body);
    const content = stringField(body, "content", { max: 500, optional: true });
    const keepPhotoIds = idArrayField(body, "keepPhotoIds");

    const menu = await saveMealMenu({
      user,
      classId,
      date,
      mealType,
      content,
      keepPhotoIds,
      newPhotos: [],
    });

    return ok({ mealType, menu });
  });
}
