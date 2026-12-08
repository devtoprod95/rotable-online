/**
 * 회원이 서비스를 이용하는 순서(홈 화면의 진행 상황). 단계 정의의 단일 저장소.
 *
 * 가입 → 심사 대기(운영진 확인, 선호 조건 기본 개수 설정) → 승인 완료 → 이용권 구매(선호 조건 추가 개수 포함, 계좌이체·프립으로 구매하고 운영진이 확인해 지급)
 *      → 회원이 선호 조건 선택 → 소개받기 → 서로 매칭 희망 → 결제(매칭권, 두 분 모두) → 두 분 모두 결제가 확인되면 서로 연락처 공개, 매칭 완료
 *
 * 지금은 회원 상태(pending/active), 이용권 결제 상태, 선호 선택 완료 여부로 알 수 있는 단계까지만 판정한다.
 * 결제 상태는 회원 상태에 따로 저장하지 않고 이용권 주문(payment_orders)에서 읽는다.
 * 소개 이후 단계는 해당 데이터(소개, 양쪽 매칭 희망, 결제)가 생기면 `resolveJourneyStep` 에 조건을 추가한다.
 */
import { MEMBER_STATUS, MEMBER_STATUS_LABEL, type MemberStatus } from "@/features/member/domain/member-options";

export const JOURNEY_STEPS = [
  {
    label:       "가입",
    title:       "가입 신청이 접수됐어요",
    description: "소중한 만남을 위해 운영진이 직접 확인합니다.",
  },
  {
    label:       MEMBER_STATUS_LABEL[MEMBER_STATUS.PENDING], // 관리자 화면과 같은 이름
    title:       "운영진이 정보를 꼼꼼히 확인하고 있어요",
    description: "사진과 프로필을 확인하고 있어요. 확인이 끝나면 알려 드릴게요.",
  },
  {
    label:          "결제",
    hideInProgress: true, // 홈 진행 상황 막대에는 보여 주지 않는다(승인 완료 뒤 결제 안내는 홈 카드가 맡는다)
    title:          "이용권을 결제해 주세요",
    description:    "승인이 끝났어요. 이용권과 고를 선호 조건 수를 정해 결제하면, 운영진이 결제를 확인한 뒤 소개가 시작돼요.",
  },
  {
    label:       "선호 선택",
    title:       "원하는 분의 조건을 골라 주세요",
    description: "결제가 확인되었어요. 이용권에 포함된 개수 안에서 가장 중요한 선호 조건을 골라 주세요.",
  },
  {
    label:       "소개",
    title:       "어울리는 분을 찾고 있어요",
    description: "고른 선호 조건에 맞는 분을 운영진이 직접 소개해 드려요.",
  },
  {
    label:       "서로 매칭 희망",
    title:       "마음에 드는 분께 매칭 희망을 보내 주세요",
    description: "두 분이 모두 매칭 희망해야 만남이 이어져요. 먼저 선택받은 경우에는 매칭 탭의 '나를 선택한 분'에서 확인할 수 있어요.",
  },
  {
    label:       "결제",
    title:       "서로 매칭 희망이 되었어요! 매칭권을 구매해 주세요",
    description: "매칭권을 구매해야 서비스를 계속 이용할 수 있어요. 두 분 모두 결제가 확인되면 서로의 연락처가 공개돼요.",
  },
  {
    label:       "만남",
    title:       "두 분의 만남이 이어졌어요",
    description: "두 분 모두 결제가 확인되어 서로의 연락처가 공개됐어요. 직접 연락해 만남을 이어 가세요.",
  },
] as const;

/**
 * 홈의 진행 상황 막대에 보여 줄 단계 수(앞에서부터). 소개 이후(서로 매칭 희망·결제·만남)는 매칭 화면에서 다루므로 홈 막대에 넣지 않는다.
 * 현재 단계가 이 수 이상이면 막대 자체를 숨긴다.
 */
export const HOME_PROGRESS_STEP_COUNT = 5;

export type JourneyStep = (typeof JOURNEY_STEPS)[number];

/**
 * 현재 단계 번호(0부터). 판정 규칙은 여기 한 곳에만 둔다.
 * 승인된 회원은 이용권 결제가 확인되기 전까지 2단계(결제), 결제 후 선호 선택을 마치기 전까지 3단계, 마친 뒤에는 4단계(소개)다.
 * prefPicked(PrefPickState.done)는 결제 후 회원이 중요 조건을 한 번 저장했는가다(0개 저장도 저장).
 */
export function resolveJourneyStep(status: MemberStatus, paid: boolean, prefPicked: boolean): number {
  if (status !== MEMBER_STATUS.ACTIVE) {
    return 1;
  }

  if (!paid) {
    return 2;
  }

  return prefPicked ? 4 : 3;
}
