import { apiFail, apiSuccess } from "@/lib/api-response";
import { reportError } from "@/server/error-report";
import { withdrawSuspended } from "@/server/services/member-profile";

/** 정지된 회원의 탈퇴(로그인 화면의 정지 안내). body: { phone, password }. 로그인한 회원은 /api/member/withdraw 를 쓴다. */
export async function POST(request: Request) {
  const body     = await request.json().catch(() => null);
  const phone    = typeof body?.phone === "string" ? body.phone : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (phone === "" || password === "") {
    return apiFail("휴대폰 번호와 비밀번호를 입력해 주세요.");
  }

  try {
    const result = await withdrawSuspended(phone, password);

    return result.ok ? apiSuccess(null, "탈퇴했어요. 그동안 이용해 주셔서 감사합니다.") : apiFail(result.message, result.status);
  } catch (error) {
    console.error("정지 회원 탈퇴 실패", error);
    await reportError(error, { where: "요청", route: "/api/auth/withdraw", extra: "정지 회원 탈퇴 실패" });

    return apiFail("탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
