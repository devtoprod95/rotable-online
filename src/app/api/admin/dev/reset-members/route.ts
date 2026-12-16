import { execFile }                from "node:child_process";
import { promisify }               from "node:util";
import { ADMIN_PAGE }              from "@/features/admin/domain/admin-pages";
import { apiFail, apiSuccess }     from "@/shared/lib/api-response";
import { guardAdmin }              from "@/features/admin/server/admin-api";

const run = promisify(execFile);

/**
 * 회원 데이터 전부 지우기(`npm run db:reset-members -- --yes` 와 같다). 로컬 개발에서만 쓴다.
 * 운영(NODE_ENV=production)에서는 최고관리자여도 없는 주소처럼 404. 되돌릴 수 없어서 화면에서 한 번 더 확인받는다.
 * 실제 삭제 로직의 원본은 scripts/reset-members.mjs 하나다(여기서 다시 구현하지 않는다).
 */
export async function POST() {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBERS);
  if (admin instanceof Response) {
    return admin;
  }

  if (process.env.NODE_ENV === "production") {
    return apiFail("찾을 수 없습니다.", 404);
  }

  try {
    const { stdout } = await run(process.execPath, ["--env-file-if-exists=.env", "scripts/reset-members.mjs", "--yes"], { cwd: process.cwd(), timeout: 120_000 });
    const lines      = stdout.trim().split("\n");

    return apiSuccess({ log: lines }, lines.slice(-2).join(" "));
  } catch (error) {
    console.error("회원 초기화 실패", error);

    return apiFail("회원 데이터를 지우지 못했어요. 서버 로그를 확인해 주세요.", 500);
  }
}
