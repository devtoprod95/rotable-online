import "server-only";
import { findMemberForAdmin } from "@/features/member/server/repository";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { formatRemaining } from "@/features/payment/domain/payment";
import { getCurrentPlan, getMatchTicketBalance, getQuota } from "@/features/payment/server/repository";
import { ASSET_OPTIONS, EDUCATION_OPTIONS, INCOME_OPTIONS, MEMBER_STATUS, PHOTO_KIND, PROFILE_TEXT_FIELDS, koreanAge, levelLabel } from "@/features/member/domain/member-options";
import type { MemberSummary } from "@/features/member/domain/member-summary";
import { formatDateTime } from "@/shared/lib/format-date";

/** 회원 목록 "상세 보기" 모달의 내용. 관리자는 공개 설정과 관계없이 모든 항목을 본다. 신분증·직업 증명 사진은 넣지 않는다(회원 상세에서만). */
export async function buildMemberSummary(id: number): Promise<MemberSummary | null> {
  const member = await findMemberForAdmin(id);
  if (member === null) {
    return null;
  }

  const p         = member.profile;
  const active    = member.status === MEMBER_STATUS.ACTIVE;
  const suspended = member.status === MEMBER_STATUS.SUSPENDED;
  const pick      = await getPrefPickState(id);
  const [quota, plan, balance] = active ? await Promise.all([getQuota(id), getCurrentPlan(id), getMatchTicketBalance(id)]) : [null, null, null];

  const photos = member.photos
    .filter((ph) => ph.kind === PHOTO_KIND.FACE || ph.kind === PHOTO_KIND.STYLE)
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === PHOTO_KIND.FACE ? -1 : 1))
    .map((ph) => ({ id: ph.id, kind: ph.kind as "face" | "style" }));

  return {
    id:      member.id,
    name:    member.name,
    phone:   member.phone,
    gender:  member.gender,
    status:  member.status,
    autoSuspendExempt: member.autoSuspendExempt,
    suspendedAt:   suspended && member.suspendedAt ? formatDateTime(member.suspendedAt) : null,
    suspendReason: suspended ? member.suspendReason : "",
    picksNone:     pick !== null && pick.saved && pick.picks.length === 0,
    photos,
    facts:   [
      { label: "출생",   value: `${p.birthYear}년생 (${koreanAge(new Date().getFullYear(), p.birthYear)}세)` },
      { label: "키",     value: `${p.height}cm` },
      { label: "직업",   value: p.job },
      { label: "사는 곳", value: `${p.region} ${p.regionDetail}`.trim() },
      { label: "MBTI",   value: p.mbti },
      { label: "종교",   value: p.religion },
      { label: "흡연",   value: p.isSmoker ? "흡연" : "비흡연" },
      { label: "음주",   value: p.drinkFrequency },
      { label: "학력",   value: levelLabel(EDUCATION_OPTIONS, p.educationLevel), public: p.publicFields.includes("education") },
      { label: "연봉",   value: levelLabel(INCOME_OPTIONS, p.incomeLevel),       public: p.publicFields.includes("income") },
      { label: "자산",   value: levelLabel(ASSET_OPTIONS, p.assetLevel),         public: p.publicFields.includes("asset") },
      { label: "자차",   value: p.hasCar ? "있음" : "없음",                       public: p.publicFields.includes("car") },
      { label: "자가",   value: p.ownsHome ? "있음" : "없음",                     public: p.publicFields.includes("home") },
    ].filter((f) => f.value !== ""),
    hobbies: p.hobbies,
    texts:   PROFILE_TEXT_FIELDS.map((f) => ({ label: f.label, text: p[f.key] })).filter((t) => t.text !== ""),
    prefs:   (pick?.items ?? []).map((item) => ({ label: item.label, value: item.value, picked: pick?.picks.includes(item.key) ?? false })),
    usage:   quota === null || balance === null ? null : { planName: plan?.name ?? null, remaining: formatRemaining(quota.remaining), tickets: balance.remaining },
  };
}
