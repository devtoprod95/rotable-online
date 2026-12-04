import { apiSuccess } from "@/shared/lib/api-response";
import { logoutAdmin } from "@/features/admin/server/admin-session";

export async function POST() {
  await logoutAdmin();

  return apiSuccess(null, "로그아웃되었습니다.");
}
