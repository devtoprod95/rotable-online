import { getCurrentAdmin } from "@/features/admin/server/admin-session";
import { touchPresence } from "@/features/admin/server/presence";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 관리자 화면이 열려 있음을 알린다(접속 중 표시). 본문: { path } 관리자 화면 경로. */
export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (admin === null) {
    return new Response(null, { status: 401 });
  }

  const body = await readJsonBody(request);
  const path = typeof body?.path === "string" ? body.path.split("?")[0] : "";

  if (path.startsWith("/admin")) {
    await touchPresence({ id: admin.adminId, name: admin.name, username: admin.username }, path);
  }

  return new Response(null, { status: 204 });
}
