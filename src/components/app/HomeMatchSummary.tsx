import Link from "next/link";
import { WITHDRAWN_NAME } from "@/domain/member-options";
import { ageBand, ORDER_STATUS, ORDER_STATUS_LABEL, type OrderStatus } from "@/domain/payment";
import { listChosenMe, listNewIntroductions, type ChosenMe } from "@/server/repositories/introduction";

/** 서로 OK 한 분의 진행 상태 문구. 매칭권 주문 상태에 따라 지금 할 일을 알려 준다. */
function mutualStatus(item: ChosenMe): string {
  const status: OrderStatus | null = item.orderStatus;

  // 관리자 결제 관리와 같은 이름(ORDER_STATUS_LABEL)을 쓴다.
  if (item.withdrawn) {
    return "탈퇴했어요";
  }

  return status === null || status === ORDER_STATUS.CANCELLED ? "매칭권을 구매해 주세요" : ORDER_STATUS_LABEL[status];
}

/** 숫자만 보여 주는 칸. 아직 확인하지 않은 것이 있으면 N 표시를 붙이고, 누르면 매칭 탭으로 이동한다. */
function CountTile({ icon, title, count, hasNew }: { icon: string; title: string; count: number; hasNew: boolean }) {
  return (
    <Link href="/matches" className="card-soft relative flex flex-col items-center gap-1 rounded-3xl bg-white px-3 py-5 text-center">
      {hasNew ? <span className="absolute right-3 top-3 rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-extrabold text-white">N</span> : null}
      <span className="text-2xl" aria-hidden="true">{icon}</span>
      <span className="text-3xl font-extrabold text-zinc-900">{count}</span>
      <span className="text-sm font-bold text-zinc-700">{title}</span>
    </Link>
  );
}

const EMPTY = <p className="mt-3 rounded-2xl bg-zinc-50 py-5 text-center text-sm text-zinc-400">아직 없어요</p>;

/**
 * 승인 완료 회원의 홈 맨 위 현황: 새로 도착한 소개·나를 선택한 분은 숫자만 2열 칸으로(확인하지 않은 것이 있으면 N), 서로 OK(내가 OK 한 분도 OK 한 경우)는 한 줄 전체 카드로.
 * 서로 OK 는 "나를 선택한 분" 중 나도 OK 한 분이라 두 번 세지 않도록 나를 선택한 분에서는 뺀다. 자세한 내용은 매칭 탭.
 * 사진·이름은 소개받은 분만 보이고, 나를 선택한 분은 매칭권 결제가 확인되기 전까지 나이대·지역만 보인다.
 */
export async function HomeMatchSummary({ memberId }: { memberId: number }) {
  const [introductions, chosen] = await Promise.all([listNewIntroductions(memberId), listChosenMe(memberId)]);
  const year                   = new Date().getFullYear();
  const mutual                 = chosen.filter((c) => c.mutual);
  const onlyChosen             = chosen.filter((c) => !c.mutual);

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <CountTile icon="💌" title="새로 도착한 소개" count={introductions.length} hasNew={introductions.some((i) => i.isNew)} />
        <CountTile icon="💗" title="나를 선택한 분" count={onlyChosen.length} hasNew={onlyChosen.some((c) => c.isNew)} />
      </div>

      <section className="card-soft rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-zinc-900">
            💞 서로 OK <span className="ml-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">{mutual.length}</span>
          </h2>
          <Link href="/matches" className="text-xs font-semibold text-brand-600">전체 보기 ›</Link>
        </div>
        <p className="mt-1 text-xs text-zinc-500">내가 OK 한 분도 나를 OK 했어요.</p>
        {mutual.length === 0 ? EMPTY : (
          <ul className="mt-3 flex flex-col gap-2">
            {mutual.slice(0, 3).map((item) => (
              <li key={item.id}>
                <Link href="/matches" className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50/60 px-4 py-3">
                  <span className="text-sm font-bold text-zinc-900">{item.withdrawn ? WITHDRAWN_NAME : item.profile ? item.profile.name : `${ageBand(item.birthYear, year)} · ${item.region}`}</span>
                  <span className="text-xs font-semibold text-brand-600">{mutualStatus(item)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
