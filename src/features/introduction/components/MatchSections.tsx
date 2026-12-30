import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { IntroProfileView } from "@/features/introduction/components/IntroProfileView";
import { IntroductionCard } from "@/features/introduction/components/IntroductionCard";
import { MatchTicketPolicy } from "@/features/payment/components/MatchTicketPolicy";
import { PartnerPhoneCopy } from "@/features/introduction/components/PartnerPhoneCopy";
import { IntroductionCarousel, ProfileCarousel } from "@/features/introduction/components/IntroductionCarousel";
import { PurchaseGuide, type BankInfo } from "@/features/payment/components/PurchaseGuide";
import { Countdown } from "@/shared/components/Countdown";
import { MINE_VISIBLE_NOTICE, NO_REPLY_DAYS, noReplyDeadline, replyDeadlineNotice } from "@/features/introduction/domain/introduction-rules";
import { MATCH_HOLD_NOTICE, MATCH_TICKET_HOLD, MUTUAL_VISIBLE_NOTICE, matchTicketDeadline, mutualVisibleUntil, type MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { MUTUAL_LABEL, TICKET_STATUS, type TicketStatus } from "@/features/payment/domain/payment";
import { countRecentPasses, getMemberSuspensionPolicy, getMatchTicketDeadline, getMatchTicketHold, listChosenMe, listMyChoices, listNewIntroductions, listVisibleMutuals, type ChosenMe } from "@/features/introduction/server/repository";
import { getPaymentSettings, getQuota } from "@/features/payment/server/repository";

/**
 * 매칭 탭(/matches/mutual · received · chosen · mine)마다 하나씩 쓰는 내용. 한 사람은 한 탭에만 나온다.
 * 네 탭 모두 한 분씩 넘겨 보는 같은 카드(ProfileCarousel)를 쓰고, 프로필 아래에 그 탭에서 할 일을 둔다.
 * 매칭권은 서로 매칭 희망 탭에서만 산다. 매칭권 미구매로 묶였으면(src/features/payment/domain/match-ticket.ts) 받은 소개·나를 선택한 분에 답할 수 없다.
 */

/** 아직 확인하지 않은 항목이 있다는 표시(홈의 N 과 같다). */
function NewMark() {
  return <span className="ml-1 rounded-full bg-brand-500 px-1.5 py-0.5 align-middle text-[10px] font-extrabold text-white">N</span>;
}

function Section({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section className="card-soft rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">{title}</h2>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-zinc-50 px-4 py-6 text-center text-sm leading-relaxed text-zinc-400">{children}</div>;
}

function Withdrawn({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-xl" aria-hidden="true">👋</span>
      <div className="min-w-0 text-sm leading-relaxed">
        <p className="font-extrabold text-zinc-900">{WITHDRAWN_NAME}</p>
        <p className="text-zinc-700">{message}</p>
      </div>
    </div>
  );
}

/** 매칭권 미구매로 묶였을 때 탭 맨 위에 보여 주는 안내. 미구매면 정지되는 기한도 함께 알린다. */
async function HoldNotice({ hold, memberId }: { hold: MatchTicketHold; memberId: number }) {
  const deadline = hold === MATCH_TICKET_HOLD.UNPAID ? await getMatchTicketDeadline(memberId) : null;

  return (
    <div className="mb-4 rounded-2xl border-2 border-brand-300 bg-brand-50 px-4 py-3">
      <p className="text-sm font-extrabold text-brand-700">🔒 {MATCH_HOLD_NOTICE[hold].title}</p>
      <p className="mt-1 text-xs leading-relaxed text-zinc-600">{MATCH_HOLD_NOTICE[hold].body}</p>
      {deadline !== null ? (
        <p className="mt-1 text-xs font-bold text-brand-700">⏰ 매칭권을 구매하지 않으면 이용이 정지돼요. <Countdown deadline={deadline.toISOString()} initialNow={new Date().toISOString()} /> 남았어요.</p>
      ) : null}
    </div>
  );
}

/** 서로 매칭 희망 카드 아래: 내 매칭권 상태에 따라 구매 안내·상대 결제 대기·연결 안내 중 하나. */
function MutualAction({ item, pay, now }: { item: ChosenMe; pay: { price: number; bank: BankInfo; fripUrl: string }; now: Date }) {
  const status: TicketStatus | null = item.orderStatus;

  // 나는 샀는데 상대가 사지 않은 채 끝난 연결: 매칭권은 자동으로 돌아와 보유 매칭권에 다시 있다(규칙은 match-ticket.ts).
  if (item.ticketReturnedAt !== null) {
    return (
      <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold leading-relaxed text-brand-700">
        {item.withdrawn ? "상대가 탈퇴해 연결할 수 없어요." : item.partnerSuspended ? "상대의 이용이 정지되어 연결할 수 없어요." : "이번 매칭은 패스됐어요."} 구매한 매칭권은 자동으로 돌려드렸어요. 다음 매칭에 그대로 쓸 수 있어요.
      </p>
    );
  }

  if (item.partnerSuspended) {
    return (
      <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm font-semibold leading-relaxed text-zinc-600">
        상대의 이용이 정지되어 연결할 수 없어요.
      </p>
    );
  }

  if (status === null) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-center text-sm font-bold text-brand-700">두 분 모두 매칭권을 구매하면 연락처가 공개돼요</p>
        <PurchaseGuide product="매칭권 1장" amount={pay.price} bank={pay.bank} fripUrl={pay.fripUrl} />
        <MatchTicketPolicy />
      </div>
    );
  }

  // 연락처가 공개됐으면 카드 맨 위(PartnerPhoneCopy)에 보여 주므로 아래에는 따로 두지 않는다.
  if (item.partnerPhone !== null) {
    return null;
  }

  // 상대의 남은 시간: 서로 매칭 희망이 된 뒤 기한 안에 상대가 사지 않으면 내 매칭권이 자동으로 돌아온다(규칙은 matchTicketDeadline).
  const deadline = status === TICKET_STATUS.CONFIRMED && !item.partnerPaid && item.mutualAt !== null ? matchTicketDeadline(item.mutualAt) : null;
  const box      = "rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold leading-relaxed text-brand-700";

  if (status === TICKET_STATUS.REFUNDED) {
    return <p className={box}>매칭권 환불이 처리되었어요.</p>;
  }

  if (item.partnerPaid) {
    return <p className={box}>두 분 모두 매칭권을 구매했어요. 연락처를 준비하고 있어요.</p>;
  }

  return (
    <p className={box}>
      매칭권 결제가 확인됐어요. 상대의 매칭권 결제를 기다리고 있어요. 그동안 다른 소개도 계속 받을 수 있어요.{" "}
      {deadline !== null ? (
        <>상대가 <b><Countdown deadline={deadline.toISOString()} initialNow={now.toISOString()} /></b> 안에 구매하지 않으면 매칭권은 자동으로 돌려드려요.</>
      ) : (
        "상대가 끝내 구매하지 않으면 매칭권은 자동으로 돌려드려요."
      )}
    </p>
  );
}

/** 이 화면에 보이는 기간(MUTUAL_VISIBLE_DAYS)이 시작된 시각: 연락처가 공개됐거나 매칭권을 돌려받은 때. 아직 시작 전이면 null. */
const visibleFrom = (item: ChosenMe): Date | null => item.revealedAt ?? item.ticketReturnedAt;

/** 서로 매칭 희망: 두 분이 매칭권 구매와 만남 안내가 여기서만 이뤄진다. */
export async function MutualSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const [mutual, hold, settings] = await Promise.all([listVisibleMutuals(memberId), getMatchTicketHold(memberId), getPaymentSettings()]); // 연락처 공개 3일 뒤에는 숨긴다
  const now                            = new Date();
  const year                           = now.getFullYear();
  // 볼 수 있는 기간이 끝나는 시각(가까운 순). 연락처가 공개됐거나 매칭권을 돌려받은 카드만 있다(기간의 원본은 mutualVisibleUntil).
  const ends                           = mutual.flatMap((item) => (item.withdrawn || item.profile === null ? [] : [visibleFrom(item)])).flatMap((from) => (from === null ? [] : [mutualVisibleUntil(from)])).sort((a, b) => a.getTime() - b.getTime());
  const pay                            = { price: settings.matchTicketPrice, bank: { name: settings.bankName, account: settings.bankAccount, holder: settings.bankHolder }, fripUrl: settings.fripUrl };

  return (
    <Section
      title={MUTUAL_LABEL}
      description={
        <>
          두 분이 서로 매칭 희망했어요. 두 분 모두 매칭권을 구매하면 서로의 연락처가 공개돼요. {MUTUAL_VISIBLE_NOTICE}
          {ends.length > 0 ? (
            <>
              {" "}{ends.length > 1 ? "가장 먼저 사라지는 분은 " : ""}<b className="text-zinc-700"><Countdown deadline={ends[0].toISOString()} initialNow={now.toISOString()} /></b> 남았어요.
            </>
          ) : null}
        </>
      }
    >
      {hold !== null ? <HoldNotice hold={hold} memberId={memberId} /> : null}
      {mutual.length === 0 ? (
        <Empty>아직 없어요. 서로 매칭 희망이 되면 가장 먼저 알려 드릴게요.</Empty>
      ) : (
        <ProfileCarousel
          slides={mutual.map((item) => ({
            key:     item.id,
            content: item.withdrawn || item.profile === null ? (
              <Withdrawn message={`서로 매칭 희망했던 분이 탈퇴했어요.${item.ticketReturnedAt !== null ? " 구매한 매칭권은 자동으로 돌려드렸어요. 다음 매칭에 그대로 쓸 수 있어요." : ""}`} />
            ) : (
              <div className="flex flex-col gap-3">
                {item.partnerPhone !== null ? <PartnerPhoneCopy phone={item.partnerPhone} /> : null}
                {item.isNew ? <p className="text-sm font-bold text-zinc-900"><NewMark /> 💞 {MUTUAL_LABEL}이 되었어요</p> : null}
                {/* 매칭권 구매·진행 상태는 프로필 위에 둔다(긴 프로필을 끝까지 내리지 않아도 바로 보이게). */}
                <MutualAction item={item} pay={pay} now={now} />
                <IntroProfileView profile={item.profile} year={year} />
              </div>
            ),
          }))}
        />
      )}
    </Section>
  );
}

/** 나를 선택한 분: 나를 먼저 매칭 희망했고 나는 아직 답하지 않은 분. 매칭 희망하면 바로 서로 매칭 희망 탭으로 옮겨진다(소개 수를 쓰지 않는다). */
export async function ChosenMeSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const [chosen, hold, policy] = await Promise.all([listChosenMe(memberId), getMatchTicketHold(memberId), getMemberSuspensionPolicy()]);
  const onlyChosen     = chosen.filter((c) => !c.mutual);
  const now            = new Date();
  const year           = now.getFullYear();
  // 무응답 기한: 매칭권 미구매로 묶여 답할 수 없는 동안은 정지하지 않으므로 보여 주지 않는다(src/features/introduction/domain/introduction-rules.ts).
  const deadlineOf     = (c: ChosenMe): Date | null => (hold === null && !c.withdrawn && c.chosenAt !== null ? noReplyDeadline(c.chosenAt) : null);
  // 여러 분이면 가장 먼저 다가오는 응답 기한을 보여 준다.
  const soonest        = onlyChosen.map(deadlineOf).filter((d): d is Date => d !== null).sort((a, b) => a.getTime() - b.getTime())[0];

  return (
    <Section title="나를 선택한 분" description="나에게 먼저 매칭 희망을 보낸 분이에요. 프로필을 보고 마음에 들면 매칭 희망을 보내 주세요.">
      {hold !== null ? <HoldNotice hold={hold} memberId={memberId} /> : null}
      {soonest !== undefined ? (
        <p className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-900">
          {replyDeadlineNotice("no_reply_chosen", !policy.noReply)}
          <span className="block font-bold"><Countdown deadline={soonest.toISOString()} initialNow={now.toISOString()} /> 남았어요.</span>
        </p>
      ) : null}
      {onlyChosen.length === 0 ? (
        <Empty>아직 없어요. 나를 선택한 분이 생기면 알려 드릴게요.</Empty>
      ) : (
        <ProfileCarousel
          slides={onlyChosen.map((item) => ({
            key:     item.id,
            content: item.withdrawn || item.profile === null ? (
              <Withdrawn message="나를 선택했던 분이 탈퇴했어요." />
            ) : (
              <IntroductionCard
                id={item.id}
                profile={item.profile}
                year={year}
                endpoint={`/api/member/chosen/${item.id}/respond`}
                locked={hold !== null}
                header={item.isNew ? <p className="text-sm font-bold text-zinc-900"><NewMark /> 💗 나를 선택했어요</p> : null}
              />
            ),
          }))}
        />
      )}
    </Section>
  );
}

/** 받은 소개: 아직 답하지 않은 소개. */
export async function ReceivedSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const [introductions, quota, hold, policy] = await Promise.all([listNewIntroductions(memberId), getQuota(memberId), getMatchTicketHold(memberId), getMemberSuspensionPolicy()]);
  const now                          = new Date();
  const year                         = now.getFullYear();
  // 무응답 기한(소개받은 시각 + 2일) 중 가장 먼저 다가오는 것. 매칭권 미구매로 묶여 답할 수 없는 동안은 정지하지 않으므로 보여 주지 않는다.
  const soonest                      = hold === null ? introductions.filter((i) => i.profile !== null).map((i) => noReplyDeadline(i.createdAt)).sort((a, b) => a.getTime() - b.getTime())[0] : undefined;

  return (
    <Section title="받은 소개" description="운영진이 직접 고른 분이에요. 옆으로 넘겨 프로필을 보고 매칭 희망 여부를 알려 주세요.">
      {hold !== null ? <HoldNotice hold={hold} memberId={memberId} /> : null}
      {soonest !== undefined ? (
        <p className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-900">
          {replyDeadlineNotice("no_reply_received", !policy.noReply)}
          <span className="block font-bold"><Countdown deadline={soonest.toISOString()} initialNow={now.toISOString()} /> 남았어요.</span>
        </p>
      ) : null}
      {introductions.length === 0 ? (
        <Empty>
          <p>아직 새로 도착한 소개가 없어요. 소개가 도착하면 알려 드릴게요.</p>
          {hold !== null ? null : quota.granted === 0 && !quota.unlimited ? (
            <Link href="/tickets" className="mt-2 inline-block font-semibold text-brand-600">소개권 보러 가기 →</Link>
          ) : quota.remaining === 0 ? (
            <Link href="/tickets" className="mt-2 inline-block font-semibold text-brand-600">소개를 모두 받았어요. 소개권 다시 결제하기 →</Link>
          ) : null}
        </Empty>
      ) : (
        <IntroductionCarousel items={introductions.map((intro) => ({ id: intro.id, profile: intro.profile }))} year={year} locked={hold !== null} />
      )}
    </Section>
  );
}

/** 내가 선택한 분: 내가 매칭 희망했고 상대의 답을 기다리는 분(서로 매칭 희망이 된 분은 제외). */
export async function MyChoicesSection({ memberId }: { memberId: number }) {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다(Cache Components)
  const [choices, hold, passed] = await Promise.all([listMyChoices(memberId), getMatchTicketHold(memberId), countRecentPasses(memberId)]);
  const mine                    = choices.filter((c) => !c.mutual);
  const year                    = new Date().getFullYear();

  return (
    <Section title="내가 선택한 분" description="내가 매칭 희망을 보낸 분이에요. 상대도 매칭 희망을 보내면 서로 매칭 희망 탭으로 옮겨 알려 드려요.">
      {hold !== null ? <HoldNotice hold={hold} memberId={memberId} /> : null}
      <div className="mb-3 rounded-2xl bg-brand-50 px-4 py-3 text-sm leading-relaxed text-zinc-700">
        <p className="font-extrabold text-brand-700">매칭 희망을 보낸 뒤에는</p>
        <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5">
          <li>상대도 매칭 희망을 보내면 <b>{MUTUAL_LABEL}</b> 탭으로 옮겨 알려 드려요.</li>
          <li>패스된 소개는 알림으로 알려 드려요.</li>
        </ul>
        <p className="mt-1.5 text-xs text-zinc-500">{MINE_VISIBLE_NOTICE} 기다리는 동안 다른 소개도 계속 받을 수 있어요.</p>
      </div>
      {passed > 0 ? (
        <p className="mb-3 text-sm font-bold text-brand-700">최근 {NO_REPLY_DAYS}일 동안 보낸 매칭 희망 중 {passed}건이 패스됐어요.</p>
      ) : null}
      {mine.length === 0 ? (
        <Empty>지금은 답을 기다리는 소개가 없어요.</Empty>
      ) : (
        <ProfileCarousel
          slides={mine.map((c) => ({
            key:     c.id,
            content: c.profile === null ? (
              <Withdrawn message="내가 매칭 희망을 보냈던 분이 탈퇴했어요." />
            ) : (
              <div className="flex flex-col gap-3">
                {c.passed ? (
                  <p className="rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-center text-sm font-bold text-zinc-800">🙏 아쉽게도 이번 소개는 패스됐어요.</p>
                ) : (
                  <p className="rounded-2xl bg-brand-50 px-4 py-3 text-center text-sm font-semibold leading-relaxed text-brand-700">
                    💗 매칭 희망을 보냈어요. 상대가 아직 답하지 않았어요
                    {c.chosenAt !== null ? <><br /><Countdown deadline={noReplyDeadline(c.chosenAt).toISOString()} initialNow={new Date().toISOString()} />  남았어요</> : null}
                  </p>
                )}
                <IntroProfileView profile={c.profile} year={year} />
              </div>
            ),
          }))}
        />
      )}
    </Section>
  );
}
