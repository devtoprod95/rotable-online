import { apiFail, apiSuccess } from "@/lib/api-response";
import { login } from "@/server/services/auth";

export async function POST(request: Request) {
  const body     = await request.json().catch(() => null);
  const phone    = typeof body?.phone === "string" ? body.phone : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (phone === "" || password === "") {
    return apiFail("휴대폰 번호와 비밀번호를 입력해 주세요.");
  }

  const result = await login(phone, password);

  return result.ok ? apiSuccess(null, "로그인되었습니다.") : apiFail(result.message, result.status);
}
