/** 목록·상세의 날짜는 시각까지 한국 시간으로 보여 준다. 예) 2026. 12. 2. 16:52 */
export const formatDateTime = (date: Date): string =>
  date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
