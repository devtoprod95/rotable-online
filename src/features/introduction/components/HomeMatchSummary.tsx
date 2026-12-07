import Link from "next/link";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { mutualProgressText } from "@/features/payment/domain/match-ticket";
import { ageBand, MUTUAL_LABEL } from "@/features/payment/domain/payment";
import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";
import { getMatchCounts, listVisibleMutuals, type ChosenMe } from "@/features/introduction/server/repository";

/** 서로 매칭 희망 한 분의 진행 문구. 매칭 탭과 같은 규칙(mutualProgressText)을 쓴다. */
function mutualStatus(item: ChosenMe): string {
  return item.ticketReturnedAt !== null ? mutualProgressText(item.orderStatus, item.partnerPaid, true) : item.withdrawn ? "탈퇴했어요" : item.partnerSuspended ? "상대 이용 정지" : mutualProgressText(item.orderStatus, item.partnerPaid);
}

/** 숫자 칸. 누르면 그 매칭 탭으로 이동한다. 확인하지 않은 것이 있으면 N 표시를 붙인다. */
function CountTile({ href, icon, title, count, hasNew }: { href: string; icon: string; title: string; count: number; hasNew: boolean }) {
  return (
    <Link href={href} className="card-soft relative flex flex-col items-center gap-0.5 rounded-3xl bg-white px-2 py-4 text-center">
      {hasNew ? <span className="absolute -right-1 -top-1 rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-extrabold text-white shadow">N</span> : null}
      <span className="text-xl" aria-hidden="true">{icon}</span>
      <span className={"text-3xl font-extrabold " + (count > 0 ? "text-brand-600" : "text-zinc-300")}>{count}</span>
      <span className="text-[12px] font-bold leading-tight text-zinc-700 break-keep">{title}</span>
    </Link>
  );
}

/**
 * 승인 완료 회원의 홈 맨 위 현황. 한눈에 들어오도록 위에서 아래로 중요한 순서다.
 * 1) 서로 매칭 희망(두 분이 서로 매칭 희망한 경우): 브랜드색 큰 카드. 상대 이름과 매칭권 진행(미구매·상대 결제 대기 등)을 줄마다 보여 준다.
 * 2) 받은 소개 · 나를 선택한 분 · 내가 선택한 분: 같은 크기의 숫자 칸 3개. 누르면 각 탭(/matches/...)으로 간다(확인하지 않은 것이 있으면 N).
 * 한 사람은 한 칸에만 센다: 서로 매칭 희망이 되면 나머지 칸에서는 빠진다. 자세한 내용은 매칭 탭.
 */
export async function HomeMatchSummary({ memberId }: { memberId: number }) {
  const [counts, mutual] = await Promise.all([getMatchCounts(memberId), listVisibleMutuals(memberId)]);
  const year             = new Date().getFullYear();

  return (
    <>
      <section className="btn-jelly rounded-3xl p-5 text-white">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">💞 {MUTUAL_LABEL} <span className="ml-1 rounded-full bg-white px-2.5 py-0.5 text-sm font-extrabold text-brand-600">{mutual.length}</span></h2>
          <Link href={MATCH_TAB_PATH.MUTUAL} className="text-xs font-bold opacity-95">전체 보기 ›</Link>
        </div>

        {mutual.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-white/20 px-4 py-4 text-center text-sm font-semibold">서로 매칭 희망이 되면 여기서 가장 먼저 알려 드려요</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {mutual.slice(0, 3).map((item) => (
              <li key={item.id}>
                <Link href={MATCH_TAB_PATH.MUTUAL} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-zinc-900">
                  <span className="min-w-0 truncate text-sm font-extrabold">
                    {item.withdrawn ? WITHDRAWN_NAME : item.profile ? item.profile.name : `${ageBand(item.birthYear, year)} · ${item.region}`}
                  </span>
                  <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{mutualStatus(item)}</span>
                </Link>
              </li>
            ))}
            {mutual.length > 3 ? <li className="text-center text-xs font-semibold opacity-90">외 {mutual.length - 3}명</li> : null}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-3 gap-3">
        <CountTile href={MATCH_TAB_PATH.RECEIVED} icon="💌" title="받은 소개"      count={counts.received.count} hasNew={counts.received.hasNew} />
        <CountTile href={MATCH_TAB_PATH.CHOSEN}   icon="💗" title="나를 선택한 분" count={counts.chosenMe.count} hasNew={counts.chosenMe.hasNew} />
        <CountTile href={MATCH_TAB_PATH.MINE}     icon="📨" title="내가 선택한 분" count={counts.mine.count}     hasNew={counts.mine.hasNew} />
      </div>
    </>
  );
}
