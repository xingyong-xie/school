import { handle, intParam, requireTeacher } from "@/lib/api";
import { ok } from "@/lib/json";
import { removeMealMenuPhoto } from "@/lib/services/meals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: { photoId: string } },
) {
  return handle(async () => {
    const user = await requireTeacher();
    const photoId = intParam(params.photoId, "照片 ID");
    const result = await removeMealMenuPhoto({ user, photoId });
    return ok({ deleted: true, ...result });
  });
}
