import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  verifyMediaToken,
  verifySession,
  type SessionUser,
} from "@/lib/auth";
import { teacherCanAccessClass } from "@/lib/guards";
import { classVisibleToParent } from "@/lib/meals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function notFound(): Response {
  return new Response("Not Found", { status: 404 });
}

/** 与日记照片一致：支持媒体令牌、Bearer、?token= 和 Cookie。 */
async function resolveUser(request: Request): Promise<SessionUser | null> {
  const url = new URL(request.url);
  const mediaToken = url.searchParams.get("mt");
  let userId: number | null = null;

  if (mediaToken) {
    userId = verifyMediaToken(mediaToken);
  } else {
    const match = /^Bearer\s+(.+)$/i.exec(
      request.headers.get("authorization") ?? "",
    );
    const token =
      match?.[1]?.trim() ||
      url.searchParams.get("token") ||
      cookies().get(SESSION_COOKIE)?.value ||
      "";
    if (token) {
      const session = verifySession(token);
      userId = session?.id ?? null;
    }
  }
  if (userId === null) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, role: true, active: true },
  });
  if (!user || !user.active) return null;
  return { id: userId, name: user.name, role: user.role };
}

async function canViewClass(
  user: SessionUser,
  classId: number,
): Promise<boolean> {
  if (user.role === "ADMIN") return true;
  if (user.role === "TEACHER") {
    return teacherCanAccessClass(user.id, classId);
  }
  if (user.role === "PARENT") {
    return classVisibleToParent(user.id, classId);
  }
  return false;
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } },
) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return notFound();

  const user = await resolveUser(request);
  if (!user) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const photo = await prisma.mealMenuPhoto.findUnique({
    where: { id },
    select: {
      data: true,
      mimeType: true,
      size: true,
      menu: { select: { classId: true } },
    },
  });
  if (!photo) return notFound();
  if (!(await canViewClass(user, photo.menu.classId))) return notFound();

  const body = Uint8Array.from(photo.data);

  return new Response(body.buffer, {
    status: 200,
    headers: {
      "Content-Type": photo.mimeType,
      "Content-Length": String(photo.size),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
