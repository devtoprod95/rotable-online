import { MATCH_TICKET_POLICY } from "@/features/payment/domain/match-ticket";

/**
 * 매칭권 구매 전 환불·이용 제한 안내. 문구의 원본은 MATCH_TICKET_POLICY.
 * 구매 버튼 아래에 접힌 상태로 두고, 누르면 펼쳐 본다(카드가 길어지지 않게).
 */
export function MatchTicketPolicy() {
  return (
    <details className="rounded-2xl border border-brand-200 bg-white px-4 py-3 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-brand-700">
        ⚠️ 구매 전 확인 사항 (환불·이용 제한)
        <span aria-hidden="true" className="text-xs text-zinc-400">펼치기 ▾</span>
      </summary>
      <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed font-semibold text-zinc-700">
        {MATCH_TICKET_POLICY.map((text) => (
          <li key={text} className="flex gap-2">
            <span aria-hidden="true">•</span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
