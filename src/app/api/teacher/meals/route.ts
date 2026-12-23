import { handle, requireTeacher } from "@/lib/api";
import { ok } from "@/lib/json";
import { loadClassDay } from "@/lib/services/meals";
import { dateParam, resolveTeacherClass } from "../_utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const url = new URL(request.url);
    const { classes, classId } = await resolveTeacherClass(
      user,
      url.searchParams.get("classId"),
    );
    const date = dateParam(url.searchParams.get("date"));

    if (classId === null) {
      return ok({
        classes,
        classId: null,
        className: null,
        date,
        meals: {
          BREAKFAST: null,
          LUNCH: null,
          DINNER: null,
          SNACK: null,
        },
        students: [],
        summary: { total: 0, recorded: 0, unrecorded: 0 },
      });
    }

    const data = await loadClassDay({ user, classId, date });
    return ok({
      classes,
      classId,
      className: classes.find((item) => item.id === classId)?.name ?? null,
      date,
      ...data,
    });
  });
}
