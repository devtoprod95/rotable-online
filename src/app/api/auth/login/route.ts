import { apiFail, apiRes, apiSuccess } from "@/shared/lib/api-response";
import { login } from "@/features/auth/server/auth";
import { readJsonBody } from "@/shared/lib/read-json-body";

export async function POST(request: Request) {
  const body     = await readJsonBody(request);
  const phone    = typeof body?.phone === "string" ? body.phone : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (phone === "" || password === "") {
    return apiFail("휴대폰 번호와 비밀번호를 입력해 주세요.");
  }

  const result = await login(phone, password);

  if (result.ok) {
    return apiSuccess(null, "로그인되었습니다.");
  }

  // 정지된 계정은 사유를 함께 돌려줘 로그인 화면이 따로 보여 준다.
  return result.suspended ? apiRes(false, result.message, { suspended: result.suspended }, result.status) : apiFail(result.message, result.status);
}
