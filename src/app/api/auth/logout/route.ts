import { apiSuccess } from "@/lib/api-response";
import { destroySession } from "@/server/services/session";

export async function POST() {
  await destroySession();

  return apiSuccess(null, "로그아웃되었습니다.");
}
