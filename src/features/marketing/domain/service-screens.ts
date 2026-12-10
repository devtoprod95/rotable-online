import { MATCH_WISH_WARNING } from "@/features/payment/domain/match-ticket";
import { MUTUAL_LABEL } from "@/features/payment/domain/payment";
import { PUSH_KIND, PUSH_MESSAGE } from "@/features/push/domain/push";

/**
 * 홍보물(메인 화면 ServiceScreens, 판매 플랫폼 상세페이지 DetailPageArtworkParts)에 보여 주는 실제 서비스 화면 예시의 데이터. 두 곳이 같은 값을 읽는다(원본은 여기 한 곳).
 * 화면 구성·문구는 실제 화면과 같고(문구는 서비스의 원본 상수를 읽는다), 사람·번호·숫자는 모두 지어낸 예시다. 번호는 누가 봐도 가짜인 010-0000-0000.
 * 사진은 실존 인물이 아닌 생성 이미지(얼굴 모자이크).
 */
export const SAMPLE_PHOTO = { male: "/images/detail/sample-male-face.jpg", female: "/images/detail/sample-female-face.jpg" };

/** 선호 조건 고르기(PreferencesForm). on = 고른 조건. */
export const SAMPLE_PICKS: { label: string; value: string; on: boolean }[] = [
  { label: "나이", value: "28세 ~ 35세",  on: true },
  { label: "지역", value: "서울, 경기",    on: true },
  { label: "키",   value: "175cm ~",       on: false },
  { label: "흡연", value: "비흡연자만",    on: false },
  { label: "종교", value: "무교, 기독교",  on: false },
];

/** 알림(PUSH_MESSAGE 그대로). 소개 도착 → 나를 선택 → 서로 매칭 희망 순. */
export const SAMPLE_PUSHES = [PUSH_KIND.INTRODUCTION, PUSH_KIND.CHOSEN_ME, PUSH_KIND.MUTUAL].map((kind) => PUSH_MESSAGE[kind]);

/** 홈 맨 위 현황(HomeMatchSummary). 서로 매칭 희망 카드와 숫자 칸 3개. */
export const SAMPLE_HOME = {
  mutualLabel: MUTUAL_LABEL,
  mutual:      [{ name: "김○○", status: "상대의 결제를 기다리는 중" }],
  tiles:       [
    { icon: "💌", title: "받은 소개",      count: 3, isNew: true },
    { icon: "💗", title: "나를 선택한 분", count: 1, isNew: true },
    { icon: "📨", title: "내가 선택한 분", count: 2, isNew: false },
  ],
};

/** 받은 소개(MatchesTabs + IntroductionCard). 탭 이름은 매칭 화면과 같다. */
export const SAMPLE_RECEIVED = {
  tabs:   [{ label: MUTUAL_LABEL, count: 1 }, { label: "받은 소개", count: 3 }, { label: "나를 선택한 분", count: 1 }, { label: "내가 선택한 분", count: 2 }],
  active: 1,
  name:   "이○○",
  info:   "1991년생 · 178cm",
  place:  "IT 기업 개발자 · 경기 성남시",
  photo:  SAMPLE_PHOTO.male,
  pass:   "패스",
  ok:     "💗 매칭 희망",
};

/** 매칭 희망 확인(IntroductionCard 의 확인 창). 문구는 MATCH_WISH_WARNING 그대로. */
export const SAMPLE_CONFIRM = {
  title:   `${SAMPLE_RECEIVED.name}님께 매칭 희망을 보낼까요?`,
  message: MATCH_WISH_WARNING,
  confirm: "매칭 보내기",
  cancel:  "취소",
};

/** 연락처 공개(PushMessage CONTACT_OPEN + PartnerPhoneCopy). */
export const SAMPLE_CONTACT = {
  push:   PUSH_MESSAGE[PUSH_KIND.CONTACT_OPEN],
  title:  MUTUAL_LABEL,
  name:   "김○○",
  info:   "1994년생 · 163cm · 서울 마포구",
  photo:  SAMPLE_PHOTO.female,
  notice: "💞 두 분 모두 매칭권을 구매했어요. 상대의 연락처예요",
  phone:  "010-0000-0000",
  copy:   "누르면 번호가 복사돼요",
  terms:  "소개 목적 외에 이용하거나 외부에 공유할 수 없어요.",
};
