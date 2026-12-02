import { guardAdmin, manageResponse } from "@/lib/admin-api";
import { saveRole } from "@/server/services/admin-manage";

export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  return manageResponse(await saveRole(null, (await request.json().catch(() => null)) ?? {}), "권한을 만들었어요.");
}
