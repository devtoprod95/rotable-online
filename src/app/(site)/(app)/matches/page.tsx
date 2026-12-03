import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MatchesSeenMarker } from "@/components/app/MatchesSeenMarker";
import { IntroProfileView } from "@/components/app/IntroProfileView";
import { IntroductionCarousel } from "@/components/app/IntroductionCarousel";
import { MatchesTabs } from "@/components/app/MatchesTabs";
import { OrderButton } from "@/components/app/OrderButton";
import { primaryButtonClass } from "@/components/form-ui";
import { MEMBER_STATUS, WITHDRAWN_NAME } from "@/domain/member-options";
import { ageBand, ORDER_KIND, ORDER_STATUS, ORDER_STATUS_LABEL } from "@/domain/payment";
import { listChosenMe, listMyChoices, listNewIntroductions } from "@/server/repositories/introduction";
import { getQuota } from "@/server/repositories/payment";
import { getPrefPickState } from "@/server/services/member-prefs";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "매칭" };

/** 매칭. 소개를 받으려면 승인과 선호 선택이 끝나야 해서, 아직이면 지금 무엇을 하면 되는지 먼저 안내한다. */
export default function MatchesPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">매칭</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-white" />}>
        <MatchesBody />
      </Suspense>
    </>
  );
}

/** 아직 확인하지 않은 항목이 있다는 표시(홈의 N 과 같다). */
function NewMark() {
  return <span className="ml-1 rounded-full bg-brand-500 px-1.5 py-0.5 align-middle text-[10px] font-extrabold text-white">N</span>;
}

function Notice({ title, body, href, action }: { title: string; body: string; href?: string; action?: string }) {
  return (
    <section className="card-soft rounded-3xl bg-white p-5">
      <p className="text-base font-bold text-zinc-900">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-zinc-500">{body}</p>
      {href && action ? (
        <Link href={href} className={primaryButtonClass + " mt-4 block text-center"}>
          {action}
        </Link>
      ) : null}
    </section>
  );
}

async function MatchesBody() {
  const member = await getCurrentMember();

  if (member?.status === MEMBER_STATUS.REJECTED) {
    return <Notice title="승인이 거절되었어요" body="홈에서 거절 사유를 확인하고 내용을 보완해 다시 등록해 주세요." href="/home" action="홈으로" />;
  }

  if (member?.status !== MEMBER_STATUS.ACTIVE) {
    return <Notice title="심사 대기 중이에요" body="운영진이 확인을 마치면 선호 조건을 고르고 소개를 받을 수 있어요." />;
  }

  const pick = await getPrefPickState(member.id);
  if (pick !== null && !pick.paid) {
    return <Notice title="이용권 결제가 먼저 필요해요" body="이용권을 결제하고 운영진이 확인하면 선호 조건을 고르고 소개를 받을 수 있어요." href="/tickets" action="이용권 보러 가기" />;
  }

  if (pick !== null && !pick.done) {
    return (
      <Notice
        title="선호 조건을 먼저 골라 주세요"
        body={`내가 정한 선호 조건 중에서 가장 중요한 ${pick.required}개를 고르면 소개가 시작돼요. 아직 선택을 마치지 않았어요.`}
        href="/picks"
        action="선호 조건 고르기"
      />
    );
  }

  const year                                 = new Date().getFullYear();
  const [introductions, chosen, mine, quota] = await Promise.all([listNewIntroductions(member.id), listChosenMe(member.id), listMyChoices(member.id), getQuota(member.id)]);

  const received = (
    <section className="card-soft rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">받은 소개</h2>
      <p className="mt-1 text-sm text-zinc-500">운영진이 직접 고른 분이에요. 옆으로 넘겨 프로필을 보고 OK 여부를 알려 주세요.</p>
      {introductions.length === 0 ? (
        <div className="mt-4 rounded-2xl bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-400">
          <p>아직 새로 도착한 소개가 없어요. 소개가 도착하면 알려 드릴게요.</p>
          {quota.granted === 0 ? (
            <Link href="/tickets" className="mt-2 inline-block font-semibold text-brand-600">이용권 보러 가기 →</Link>
          ) : quota.remaining === 0 ? (
            <Link href="/tickets" className="mt-2 inline-block font-semibold text-brand-600">소개를 모두 받았어요. 이용권 다시 결제하기 →</Link>
          ) : null}
        </div>
      ) : (
        <div className="mt-4">
          <IntroductionCarousel items={introductions.map((intro) => ({ id: intro.id, profile: intro.profile }))} year={year} />
        </div>
      )}
    </section>
  );

  const chosenMe = (
    <section className="card-soft rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">나를 선택한 분</h2>
      <p className="mt-1 text-sm text-zinc-500">나를 먼저 선택한 분이에요. 매칭권을 결제하면 프로필을 보고 만남을 이어 갈 수 있어요.</p>
      {chosen.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-zinc-50 px-4 py-6 text-center leading-relaxed text-sm text-zinc-400">아직 없어요. 나를 선택한 분이 생기면 알려 드릴게요.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
            {chosen.map((item) => (
              <div key={item.id} className="rounded-2xl border border-brand-100 p-4">
                {item.withdrawn ? (
                  <div className="flex flex-col gap-1 text-sm">
                    <p className="font-bold text-zinc-500">
                      {item.isNew ? <NewMark /> : null} {WITHDRAWN_NAME}
                      {item.mutual ? <span className="ml-1 text-zinc-400">(서로 OK)</span> : null}
                    </p>
                    <p className="text-zinc-500">
                      나를 선택했던 분이 탈퇴했어요.
                      {item.orderStatus === ORDER_STATUS.CONFIRMED || item.orderStatus === ORDER_STATUS.REPORTED ? " 매칭권 결제는 운영진이 확인해 안내해 드릴게요. 문의하기로 알려 주셔도 돼요." : ""}
                    </p>
                  </div>
                ) : item.profile ? (
                  <div className="flex flex-col gap-3">
                    <IntroProfileView profile={item.profile} year={year} />
                    <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-700">운영진이 카카오톡 방을 열어 두 분을 연결해 드려요.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm font-bold text-zinc-900">
                      {item.isNew ? <NewMark /> : null} 💗 {ageBand(item.birthYear, year)} · {item.region}에 사는 분이 나를 선택했어요
                      {item.mutual ? <span className="ml-1 text-brand-600">(서로 OK)</span> : null}
                    </p>
                    {item.orderId !== null && item.orderStatus !== ORDER_STATUS.CANCELLED ? (
                      <Link href={`/tickets/${item.orderId}`} className={primaryButtonClass + " block text-center"}>
                        {item.orderStatus === ORDER_STATUS.WAITING ? "입금 안내 보기" : ORDER_STATUS_LABEL[ORDER_STATUS.REPORTED]}
                      </Link>
                    ) : (
                      <OrderButton
                        body={{ kind: ORDER_KIND.MATCH, introductionId: item.id }}
                        label="매칭권 구매하기"
                        confirmTitle="매칭권을 구매할까요?"
                        confirmMessage="결제가 확인되면 프로필을 보고 만남을 이어 갈 수 있어요."
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
      )}
    </section>
  );

  const myChoices = (
    <section className="card-soft rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">내가 선택한 분</h2>
      <p className="mt-1 text-sm text-zinc-500">내가 OK 를 보낸 분이에요. 상대도 나를 선택하면 서로 OK 로 알려 드려요.</p>
      {mine.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-zinc-50 px-4 py-6 text-center leading-relaxed text-sm text-zinc-400">아직 OK 를 보낸 분이 없어요. 받은 소개에서 마음에 드는 분께 OK 를 보내 보세요.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {mine.map((c) => (
            <li key={c.id} className={"flex items-center gap-3 rounded-2xl border p-3 " + (c.mutual ? "border-brand-300 bg-brand-50" : "border-brand-100")}>
              {c.photoId !== null ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/photos/${c.photoId}`} alt={`${c.name}님 사진`} className="h-16 w-16 shrink-0 rounded-xl bg-brand-50 object-cover object-[center_25%]" />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-2xl" aria-hidden="true">💌</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-zinc-900">
                  {c.name} {c.withdrawn ? null : <span className="font-semibold text-zinc-500">{year - c.birthYear}세</span>}
                </p>
                {c.withdrawn ? null : <p className="truncate text-xs text-zinc-500">{c.region} · {c.job}</p>}
                {c.withdrawn ? (
                  <p className="mt-1 text-xs font-semibold text-zinc-400">탈퇴한 회원이에요</p>
                ) : c.mutual ? (
                  <p className="mt-1 text-xs font-bold text-brand-700">💗 서로 OK 예요. &lsquo;나를 선택한 분&rsquo;에서 매칭권을 결제하면 만남을 이어 가요</p>
                ) : (
                  <p className="mt-1 text-xs font-semibold text-zinc-500">상대의 답을 기다리고 있어요</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <>
      <MatchesSeenMarker />
      <MatchesTabs
        tabs={[
          { key: "received", label: "받은 소개",      count: introductions.length, hasNew: introductions.some((i) => i.isNew), content: received },
          { key: "chosenMe", label: "나를 선택한 분", count: chosen.length,        hasNew: chosen.some((c) => c.isNew),        content: chosenMe },
          { key: "mine",     label: "내가 선택한 분", count: mine.length,          hasNew: false,                              content: myChoices },
        ]}
      />
    </>
  );
}
