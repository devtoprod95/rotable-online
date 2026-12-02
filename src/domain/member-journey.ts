/**
 * 회원이 서비스를 이용하는 순서(홈 화면의 진행 상황). 단계 정의의 단일 저장소.
 *
 * 가입 → 운영진 확인(선호 조건 최대 수 설정) → 회원이 선호 조건 선택 → 소개받기
 *      → 서로 OK → 결제(매칭권) → 운영진이 카톡방 개설, 매칭 완료
 *
 * 지금은 회원 상태(pending/active)와 선호 선택 완료 여부로 알 수 있는 단계까지만 판정한다.
 * 소개 이후 단계는 해당 데이터(소개, 양쪽 OK, 결제)가 생기면 `resolveJourneyStep` 에 조건을 추가한다.
 */
import { MEMBER_STATUS, type MemberStatus } from "@/domain/member-options";

export const JOURNEY_STEPS = [
  {
    label:       "가입",
    badge:       "가입 완료",
    title:       "가입 신청이 접수됐어요",
    description: "소중한 만남을 위해 운영진이 직접 확인합니다.",
  },
  {
    label:       "운영진 확인",
    badge:       "확인 중",
    title:       "운영진이 정보를 꼼꼼히 확인하고 있어요",
    description: "사진과 프로필을 확인한 뒤, 소개받을 수 있는 선호 조건의 개수를 정해 드려요. 확인이 끝나면 알려 드릴게요.",
  },
  {
    label:       "선호 선택",
    badge:       "선택 차례",
    title:       "원하는 분의 조건을 골라 주세요",
    description: "운영진이 확인을 마쳤어요. 정해진 개수 안에서 가장 중요한 선호 조건을 골라 주세요.",
  },
  {
    label:       "소개",
    badge:       "소개 준비 중",
    title:       "어울리는 분을 찾고 있어요",
    description: "고른 선호 조건에 맞는 분을 운영진이 직접 소개해 드려요.",
  },
  {
    label:       "서로 OK",
    badge:       "답변 대기",
    title:       "마음에 드는 분께 OK 를 보내 주세요",
    description: "두 분이 모두 OK 해야 다음 단계로 넘어가요. 한쪽의 선택은 상대에게 공개되지 않아요.",
  },
  {
    label:       "결제",
    badge:       "결제 대기",
    title:       "서로 OK 했어요! 매칭권을 준비해 주세요",
    description: "계좌이체로 매칭권을 결제하면 운영진이 입금을 확인해요.",
  },
  {
    label:       "만남",
    badge:       "매칭 완료",
    title:       "두 분의 만남이 이어졌어요",
    description: "운영진이 카카오톡 방을 열어 두 분을 연결해 드려요.",
  },
] as const;

/**
 * 홈의 진행 상황 막대에 보여 줄 단계 수(앞에서부터). 소개 이후(서로 OK·결제·만남)는 매칭 화면에서 다루므로 홈 막대에 넣지 않는다.
 * 현재 단계가 이 수 이상이면 막대 자체를 숨긴다.
 */
export const HOME_PROGRESS_STEP_COUNT = 4;

/** 홈에서 "매칭 보기"·"문의하기" 바로가기를 보여 줄 첫 단계(소개). 그 전에는 볼 내용이 없다. */
export const HOME_SHORTCUT_FROM_STEP = 3;

export type JourneyStep = (typeof JOURNEY_STEPS)[number];

/**
 * 현재 단계 번호(0부터). 판정 규칙은 여기 한 곳에만 둔다.
 * 승인된 회원은 선호 선택을 마치기 전까지 3단계(선호 선택), 마친 뒤에는 4단계(소개)다.
 */
export function resolveJourneyStep(status: MemberStatus, prefPicked: boolean): number {
  if (status !== MEMBER_STATUS.ACTIVE) {
    return 1;
  }

  return prefPicked ? 3 : 2;
}
