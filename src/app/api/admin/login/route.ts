import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { loginAdmin } from "@/features/admin/server/admin-session";

export async function POST(request: Request) {
  const body     = await request.json().catch(() => null);
  const id       = typeof body?.id === "string" ? body.id : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (id === "" || password === "") {
    return apiFail("아이디와 비밀번호를 입력해 주세요.");
  }

  const result = await loginAdmin(id, password);

  return result.ok ? apiSuccess(null, "로그인되었습니다.") : apiFail(result.message, result.status);
}
