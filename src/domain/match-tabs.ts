/** 매칭 탭 주소. 매칭 화면의 탭과 홈의 이동 카드가 같은 값을 쓴다(단일 저장소). 서로 매칭 희망 가 맨 앞이다. */
export const MATCH_TAB_PATH = {
  MUTUAL:   "/matches/mutual",   // 서로 매칭 희망
  RECEIVED: "/matches/received", // 받은 소개
  CHOSEN:   "/matches/chosen",   // 나를 선택한 분
  MINE:     "/matches/mine",     // 내가 선택한 분
} as const;
