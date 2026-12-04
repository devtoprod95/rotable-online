import { guardAdmin, manageResponse } from "@/features/admin/server/admin-api";
import { saveAdmin } from "@/features/admin/server/admin-manage";

export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  return manageResponse(await saveAdmin(null, (await request.json().catch(() => null)) ?? {}), "관리자를 만들었어요.");
}
