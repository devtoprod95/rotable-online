/**
 * 관리자 회원 목록의 "상세 보기" 모달에 보여 줄 읽기 전용 요약. 클라이언트에서도 쓰는 모양이라 서버 전용 코드를 넣지 않는다.
 * 값은 따로 저장하지 않고 회원 상세·소개 수·선호 조건 판정(getPrefPickState)에서 그때그때 만든다(member-summary 서버 파일).
 */
export interface MemberSummary {
  id:      number;
  name:    string;
  phone:   string;
  gender:  string;
  status:  string;
  autoSuspendExempt: boolean;
  suspendedAt:   string | null; // 정지 일시(한국 시간). 정지 상태가 아니거나 기록이 없으면 null
  suspendReason: string;  // 정지 사유(member_accounts.suspend_reason). 정지 상태일 때만 채워서 보낸다. 빈 문자열 = 표시 안 함
  picksNone:     boolean; // 선호 조건을 저장했지만 중요 조건을 하나도 고르지 않음(저장 시각은 있고 고른 항목이 0개)
  photos:  { id: number; kind: "face" | "style" }[];
  facts:   { label: string; value: string; public?: boolean }[]; // public: 소개 상대에게 공개한 항목인가(member_profiles.public_fields). 공개 설정이 없는 항목은 생략
  hobbies: string[];
  texts:   { label: string; text: string }[];
  prefs:   { label: string; value: string; picked: boolean }[];
  usage:   { planName: string | null; remaining: string; tickets: number } | null; // 승인 완료 회원만. remaining 은 "3명"·"무제한"(formatRemaining, JSON 이 Infinity 를 못 담아 글자로 보낸다)
}
