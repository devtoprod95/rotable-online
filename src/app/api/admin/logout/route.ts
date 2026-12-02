import { apiSuccess } from "@/lib/api-response";
import { logoutAdmin } from "@/server/services/admin-session";

export async function POST() {
  await logoutAdmin();

  return apiSuccess(null, "로그아웃되었습니다.");
}
