import { apiSuccess } from "@/shared/lib/api-response";
import { destroySession } from "@/features/auth/server/session";

export async function POST() {
  await destroySession();

  return apiSuccess(null, "로그아웃되었습니다.");
}
