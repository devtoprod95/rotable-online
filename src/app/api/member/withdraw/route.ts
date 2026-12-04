import { apiFail, apiSuccess } from "@/lib/api-response";
import { reportError } from "@/server/error-report";
import { getCurrentMember, destroySession } from "@/server/services/session";
import { withdraw } from "@/server/services/member-profile";

/** 회원 탈퇴. body: { password }. 비밀번호를 확인하고 모든 정보를 지운 뒤 로그아웃한다. 상태와 관계없이 탈퇴할 수 있다. */
export async function POST(request: Request) {
  const member = await getCurrentMember();
  if (member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  const body     = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  if (password === "") {
    return apiFail("비밀번호를 입력해 주세요.");
  }

  try {
    const result = await withdraw(member.id, password);
    if (!result.ok) {
      return apiFail(result.message, result.status);
    }
  } catch (error) {
    console.error("회원 탈퇴 실패", error);
    await reportError(error, { where: "요청", route: "/api/member/withdraw", extra: "회원 탈퇴 실패" });

    return apiFail("탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }

  await destroySession();

  return apiSuccess(null, "탈퇴했어요. 그동안 이용해 주셔서 감사합니다.");
}
