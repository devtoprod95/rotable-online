import { MATCH_TICKET_POLICY } from "@/domain/match-ticket";

/** 매칭권 구매 화면(매칭 탭 구매 전 · 입금 안내)에서 눈에 띄게 보여 주는 환불·이용 제한 안내. 문구의 원본은 MATCH_TICKET_POLICY. */
export function MatchTicketPolicy() {
  return (
    <div className="rounded-2xl border-2 border-brand-300 bg-brand-50 px-4 py-4">
      <p className="text-sm font-extrabold text-brand-700">⚠️ 구매 전에 꼭 확인해 주세요</p>
      <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed font-semibold text-zinc-700">
        {MATCH_TICKET_POLICY.map((text) => (
          <li key={text} className="flex gap-2">
            <span aria-hidden="true">•</span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
