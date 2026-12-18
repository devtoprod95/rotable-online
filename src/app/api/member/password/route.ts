import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { destroySession } from "@/features/auth/server/session";
import { guardMember } from "@/features/auth/server/member-api";
import { changePassword } from "@/features/member/server/member-profile";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 비밀번호 변경. body: { current: string, next: string } */
export async function PUT(request: Request) {
  const member = await guardMember([MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE, MEMBER_STATUS.REJECTED]);
  if (member instanceof Response) {
    return member;
  }

  const body    = await readJsonBody(request);
  const current = typeof body?.current === "string" ? body.current : "";
  const next    = typeof body?.next === "string" ? body.next : "";
  if (current === "" || next === "") {
    return apiFail("지금 비밀번호와 새 비밀번호를 입력해 주세요.");
  }

  const result = await changePassword(member.id, current, next);

  if (result.ok) {
    await destroySession();
  }

  return result.ok ? apiSuccess(null, "비밀번호를 바꿨어요.") : apiFail(result.message, result.status);
}
