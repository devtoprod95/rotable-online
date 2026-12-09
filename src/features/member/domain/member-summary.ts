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
  photos:  { id: number; kind: "face" | "style" }[];
  facts:   { label: string; value: string }[];
  hobbies: string[];
  texts:   { label: string; text: string }[];
  prefs:   { label: string; value: string; picked: boolean }[];
  usage:   { planName: string | null; remaining: string; tickets: number } | null; // 승인 완료 회원만. remaining 은 "3명"·"무제한"(formatRemaining, JSON 이 Infinity 를 못 담아 글자로 보낸다)
}
