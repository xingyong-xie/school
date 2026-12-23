import {
  ApiError,
  handle,
  requireChild,
  requireParent,
} from "@/lib/api";
import { isValidDateString, todayString } from "@/lib/format";
import { ok } from "@/lib/json";
import { loadChildDay } from "@/lib/services/meals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } },
) {
  return handle(async () => {
    const user = await requireParent();
    const child = await requireChild(user, Number(params.id));

    const rawDate = new URL(request.url).searchParams.get("date");
    const date = rawDate === null || rawDate === "" ? todayString() : rawDate;
    if (!isValidDateString(date)) {
      throw new ApiError(
        "VALIDATION",
        "日期格式应为有效的 YYYY-MM-DD",
        400,
      );
    }

    return ok(
      await loadChildDay({ user, studentId: child.id, date }),
    );
  });
}
