import Link from "next/link";
import { connection } from "next/server";
import { IntroProfileView } from "@/components/app/IntroProfileView";
import { IntroductionCarousel } from "@/components/app/IntroductionCarousel";
import { OrderButton } from "@/components/app/OrderButton";
import { primaryButtonClass } from "@/components/form-ui";
import { WITHDRAWN_NAME } from "@/domain/member-options";
import { ageBand, ORDER_KIND, ORDER_STATUS, ORDER_STATUS_LABEL } from "@/domain/payment";
import { listChosenMe, listMyChoices, listNewIntroductions, type ChosenMe } from "@/server/repositories/introduction";
import { getQuota } from "@/server/repositories/payment";

/**
 * 매칭 탭(/matches/mutual · received · chosen · mine)마다 하나씩 쓰는 내용. 한 사람은 한 탭에만 나온다.
 * 서로 OK 가 되면 "나를 선택한 분"·"내가 선택한 분"에서는 빠지고 "서로 OK" 에만 보인다(서로 OK 여부는 listChosenMe 의 mutual 로 판정).
 */

/** 아직 확인하지 않은 항목이 있다는 표시(홈의 N 과 같다). */
function NewMark() {
  return <span className="ml-1 rounded-full bg-brand-500 px-1.5 py-0.5 align-middle text-[10px] font-extrabold text-white">N</span>;
}

/** 나를 선택한 분 카드 목록. 서로 OK 탭과 나를 선택한 분 탭이 같은 카드를 쓴다(결제 전에는 나이대·지역만, 결제 확인 뒤 프로필 전체). */
function ChosenList({ chosen, title, description, empty }: { chosen: ChosenMe[]; title: string; description: string; empty: string }) {
  const year = new Date().getFullYear();

  return (
    <section className="card-soft rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">{title}</h2>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
      {chosen.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-zinc-50 px-4 py-6 text-center leading-relaxed text-sm text-zinc-400">{empty}</p>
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
}

/** 서로 OK: 내가 OK 한 분도 나를 OK 한 분. 매칭권 결제와 만남 안내가 여기서 이뤄진다. */
export async function MutualSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const mutual = (await listChosenMe(memberId)).filter((c) => c.mutual);

  return <ChosenList chosen={mutual} title="서로 OK" description="두 분이 서로 OK 했어요. 매칭권을 결제하면 프로필을 보고 만남을 이어 갈 수 있어요." empty="아직 없어요. 서로 OK 가 되면 가장 먼저 알려 드릴게요." />;
}

/** 나를 선택한 분: 나를 먼저 OK 했고 나는 아직 답하지 않은 분(서로 OK 가 된 분은 제외). */
export async function ChosenMeSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const onlyChosen = (await listChosenMe(memberId)).filter((c) => !c.mutual);

  return <ChosenList chosen={onlyChosen} title="나를 선택한 분" description="나를 먼저 선택한 분이에요. 매칭권을 결제하면 프로필을 보고 만남을 이어 갈 수 있어요." empty="아직 없어요. 나를 선택한 분이 생기면 알려 드릴게요." />;
}

/** 받은 소개: 아직 답하지 않은 소개. */
export async function ReceivedSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const [introductions, quota] = await Promise.all([listNewIntroductions(memberId), getQuota(memberId)]);
  const year                   = new Date().getFullYear();

  return (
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
}

/** 내가 선택한 분: 내가 OK 했고 상대의 답을 기다리는 분(서로 OK 가 된 분은 제외). */
export async function MyChoicesSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const mine = (await listMyChoices(memberId)).filter((c) => !c.mutual);
  const year = new Date().getFullYear();

  return (
    <section className="card-soft rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">내가 선택한 분</h2>
      <p className="mt-1 text-sm text-zinc-500">내가 OK 를 보낸 분이에요. 상대도 나를 선택하면 서로 OK 탭으로 옮겨 알려 드려요.</p>
      {mine.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-zinc-50 px-4 py-6 text-center leading-relaxed text-sm text-zinc-400">아직 OK 를 보낸 분이 없어요. 받은 소개에서 마음에 드는 분께 OK 를 보내 보세요.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {mine.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-brand-100 p-3">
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
}
