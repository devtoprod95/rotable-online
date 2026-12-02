import { ADMIN_PAGE } from "@/domain/admin-pages";
import { GENDER, SELECTABLE_MEMBER_STATUSES } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { createDummyMembers, DUMMY_COUNT_MAX, type DummyGenderChoice, type DummyStatusChoice } from "@/server/services/dev-dummy-members";

const STATUS_CHOICES: string[] = [...SELECTABLE_MEMBER_STATUSES, "mixed"];
const GENDER_CHOICES: string[] = [...Object.values(GENDER), "mixed"];

/**
 * 로컬 개발 전용: 더미 회원 만들기. 운영(NODE_ENV=production)에서는 없는 주소처럼 404 로 막는다.
 * body: { count: 1~50, status: pending|active|rejected|suspended|mixed, gender: M|F|mixed }
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return apiFail("찾을 수 없습니다.", 404);
  }

  const admin = await guardAdmin(ADMIN_PAGE.MEMBERS);
  if (admin instanceof Response) {
    return admin;
  }

  const body   = await request.json().catch(() => null);
  const count  = Number(body?.count);
  const status = String(body?.status ?? "");
  const gender = String(body?.gender ?? "");

  if (!Number.isInteger(count) || count < 1 || count > DUMMY_COUNT_MAX) {
    return apiFail(`인원은 1~${DUMMY_COUNT_MAX}명으로 정해 주세요.`);
  }

  if (!STATUS_CHOICES.includes(status) || !GENDER_CHOICES.includes(gender)) {
    return apiFail("상태와 성별을 다시 선택해 주세요.");
  }

  try {
    const created = await createDummyMembers(count, status as DummyStatusChoice, gender as DummyGenderChoice);

    return apiSuccess({ created }, `더미 회원 ${created}명을 만들었어요.`);
  } catch (error) {
    console.error("더미 회원 만들기 실패", error);

    return apiFail("더미 회원을 만들지 못했어요. 서버 로그를 확인해 주세요.", 500);
  }
}
