import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { GENDER, MEMBER_STATUS, PREF_PICK_LIMIT, SELECTABLE_MEMBER_STATUSES } from "@/features/member/domain/member-options";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { findPlan } from "@/features/payment/server/repository";
import { createDummyMembers, DUMMY_COUNT_MAX, type DummyGenderChoice, type DummyStatusChoice } from "@/features/member/server/dev-dummy-members";
import { readJsonBody } from "@/shared/lib/read-json-body";

const STATUS_CHOICES: string[] = [...SELECTABLE_MEMBER_STATUSES];
const GENDER_ALL                = "all"; // 남녀 모두: 성별마다 count 명씩 만든다
const GENDER_CHOICES: string[]   = [...Object.values(GENDER), GENDER_ALL];

/**
 * 더미 회원 만들기. 로컬 개발에서는 회원 관리 권한이 있으면, 운영(NODE_ENV=production)에서는 최고관리자만 쓸 수 있다(그 외에는 없는 주소처럼 404).
 * body: { count: 1~50, status: pending|active|rejected|suspended, gender: M|F|all, planId, basePicks, extraPicks }
 * gender all = 남녀 각각 count 명.
 * planId·basePicks·extraPicks 는 승인 완료(active)일 때만 쓴다(이용권, 선호 조건 기본 개수, 이용권과 함께 산 추가 개수. 합은 최대 6).
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBERS);
  if (admin instanceof Response) {
    return admin;
  }

  if (process.env.NODE_ENV === "production" && !admin.isSuper) {
    return apiFail("찾을 수 없습니다.", 404);
  }

  const body   = await readJsonBody(request);
  const count  = Number(body?.count);
  const status = String(body?.status ?? "");
  const gender = String(body?.gender ?? "");

  const planId     = Number(body?.planId);
  const basePicks  = Number(body?.basePicks);
  const extraPicks = Number(body?.extraPicks);

  if (!Number.isInteger(count) || count < 1 || count > DUMMY_COUNT_MAX) {
    return apiFail(`인원은 1~${DUMMY_COUNT_MAX}명으로 정해 주세요.`);
  }

  if (!STATUS_CHOICES.includes(status) || !GENDER_CHOICES.includes(gender)) {
    return apiFail("상태와 성별을 다시 선택해 주세요.");
  }

  if (status === MEMBER_STATUS.ACTIVE) {
    if (!Number.isInteger(planId) || planId < 1 || (await findPlan(planId)) === null) {
      return apiFail("이용권을 다시 선택해 주세요.");
    }

    if (!Number.isInteger(basePicks) || basePicks < PREF_PICK_LIMIT.MIN || basePicks > PREF_PICK_LIMIT.MAX) {
      return apiFail(`선호 조건 기본 개수는 ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개로 정해 주세요.`);
    }

    if (!Number.isInteger(extraPicks) || extraPicks < 0 || basePicks + extraPicks > PREF_PICK_LIMIT.MAX) {
      return apiFail(`선호 조건은 기본 개수와 추가 개수를 합쳐 최대 ${PREF_PICK_LIMIT.MAX}개예요.`);
    }
  }

  try {
    const genders = gender === GENDER_ALL ? (Object.values(GENDER) as DummyGenderChoice[]) : [gender as DummyGenderChoice];
    const total   = { created: 0, duplicatePhone: 0, duplicatePhoto: 0 };
    for (const g of genders) {
      const r = await createDummyMembers(count, status as DummyStatusChoice, g, { planId, basePicks, extraPicks });
      total.created        += r.created;
      total.duplicatePhone += r.duplicatePhone;
      total.duplicatePhoto += r.duplicatePhoto;
    }

    // 요청보다 적게 만들었으면 못 만든 이유를 인원과 함께 알린다.
    const requested = count * genders.length;
    const reasons   = [
      total.duplicatePhoto > 0 ? `${total.duplicatePhoto}명은 고른 사진을 다른 회원이 이미 쓰고 있어 만들지 못했어요(사진 한 장은 한 회원에게만 연결할 수 있어요).` : "",
      total.duplicatePhone > 0 ? `${total.duplicatePhone}명은 임의 휴대폰 번호가 5번 연속 기존 번호와 겹쳐 만들지 못했어요. 다시 시도해 주세요.` : "",
    ].filter(Boolean);
    const message   = total.created === requested ? `더미 회원 ${total.created}명을 만들었어요.` : `요청한 ${requested}명 중 ${total.created}명을 만들었어요. ${reasons.join(" ")}`;

    return apiSuccess(total, message);
  } catch (error) {
    console.error("더미 회원 만들기 실패", error);

    return apiFail("더미 회원을 만들지 못했어요. 서버 로그를 확인해 주세요.", 500);
  }
}
