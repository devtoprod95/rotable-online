import Image from "next/image";
import type { ReactNode } from "react";
import { ScreenSwiper } from "@/features/marketing/components/ScreenSwiper";
import { SAMPLE_CONFIRM, SAMPLE_CONTACT, SAMPLE_HOME, SAMPLE_PICKS, SAMPLE_PUSHES, SAMPLE_RECEIVED } from "@/features/marketing/domain/service-screens";

/**
 * 메인 화면의 "서비스 화면 예시". 실제 화면(선호 조건 고르기·홈 현황·받은 소개·매칭 희망 확인·연락처 공개·알림)과 같은 구성·문구를 폰 틀에 담아 보여 준다.
 * 데이터는 service-screens.ts 한 곳에서 읽는다(상세페이지 그림 DetailPageArtworkParts 와 같다). 값은 모두 지어낸 예시다(가짜 번호, 모자이크한 생성 이미지).
 */
const PHONE  = "relative mx-auto w-full max-w-[300px] rounded-[2.5rem] bg-zinc-900 p-2.5 shadow-xl";
const SCREEN = "flex h-[35rem] flex-col gap-3 rounded-[2rem] bg-zinc-50 px-4 pt-9 pb-5";

function Phone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={PHONE} role="img" aria-label={label}>
      <div className="absolute top-4 left-1/2 h-4 w-20 -translate-x-1/2 rounded-full bg-zinc-900" aria-hidden="true" />
      <div className={SCREEN} aria-hidden="true">{children}</div>
    </div>
  );
}

function Push({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5 shadow">
      <Image src="/rotable-logo.png" alt="" width={32} height={32} className="shrink-0 rounded-lg" />
      <div className="flex min-w-0 flex-col">
        <span className="text-[11px] font-bold text-zinc-900">{title}</span>
        <span className="text-[10px] leading-snug text-zinc-600">{body}</span>
      </div>
    </div>
  );
}

function Picks() {
  const chosen = SAMPLE_PICKS.filter((p) => p.on).length;

  return (
    <Phone label="선호 조건 고르기 화면 예시">
      <p className="text-base font-extrabold text-zinc-900">2. 선호 조건 고르기</p>
      <p className="text-[11px] leading-relaxed text-zinc-500">정한 조건 중에서 꼭 지켜야 할 조건을 골라 저장해요. 운영진은 이 조건에 맞는 분만 소개해요.</p>
      <p className="rounded-xl bg-brand-50 px-3 py-2 text-[11px] font-semibold text-brand-700">최대 {SAMPLE_PICKS.length}개 중 {chosen}개 골랐어요 · 0개로 저장해도 돼요</p>
      <ul className="flex flex-col gap-1.5">
        {SAMPLE_PICKS.map((p) => (
          <li key={p.label} className={"flex items-center gap-2.5 rounded-xl border-2 px-3 py-2 " + (p.on ? "border-brand-500 bg-brand-50" : "border-zinc-200 bg-white")}>
            <span className={"flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold " + (p.on ? "bg-brand-500 text-white" : "border-2 border-zinc-300 text-transparent")}>✓</span>
            <span className="flex flex-col">
              <span className="text-xs font-bold text-zinc-900">{p.label}</span>
              <span className="text-[11px] text-zinc-500">{p.value}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="btn-jelly mt-1 rounded-xl py-2.5 text-center text-xs font-extrabold text-white">저장</p>
    </Phone>
  );
}

function Pushes() {
  return (
    <Phone label="알림 화면 예시">
      <p className="text-base font-extrabold text-zinc-900">알림</p>
      {SAMPLE_PUSHES.map((m) => <Push key={m.title} title={m.title} body={m.body} />)}
    </Phone>
  );
}

function Home() {
  return (
    <Phone label="홈 현황 화면 예시">
      <div className="btn-jelly rounded-2xl p-3.5 text-white">
        <p className="text-sm font-extrabold">💞 {SAMPLE_HOME.mutualLabel} <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs text-brand-600">{SAMPLE_HOME.mutual.length}</span></p>
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {SAMPLE_HOME.mutual.map((m) => (
            <li key={m.name} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-zinc-900">
              <span className="text-xs font-extrabold">{m.name}</span>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">{m.status}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {SAMPLE_HOME.tiles.map((t) => (
          <div key={t.title} className="relative flex flex-col items-center gap-0.5 rounded-2xl bg-white px-1 py-3 text-center shadow-sm">
            {t.isNew ? <span className="absolute -top-1.5 -right-1 rounded-full bg-brand-500 px-1.5 text-[9px] font-extrabold text-white">N</span> : null}
            <span className="text-base">{t.icon}</span>
            <span className={"text-2xl font-extrabold " + (t.count > 0 ? "text-brand-600" : "text-zinc-300")}>{t.count}</span>
            <span className="text-[10px] leading-tight font-bold break-keep text-zinc-700">{t.title}</span>
          </div>
        ))}
      </div>
    </Phone>
  );
}

function Received() {
  const r = SAMPLE_RECEIVED;

  return (
    <Phone label="받은 소개 화면 예시">
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-white p-1 shadow-sm">
        {r.tabs.map((t, i) => (
          <div key={t.label} className={"flex min-h-11 flex-col items-center justify-center rounded-lg px-0.5 text-center text-[9px] leading-tight font-bold break-keep " + (i === r.active ? "bg-brand-500 text-white" : "text-zinc-500")}>
            <span>{t.label}</span>
            <span className="opacity-80">{t.count}명</span>
          </div>
        ))}
      </div>
      <div className="relative min-h-60 flex-1 overflow-hidden rounded-2xl">
        <Image src={r.photo} alt="" fill sizes="300px" className="object-cover object-[center_25%]" />
        <div className="absolute inset-x-0 bottom-0 flex flex-col bg-gradient-to-t from-black/65 to-transparent px-3 pt-10 pb-3 text-white">
          <span className="text-base font-extrabold">{r.name}</span>
          <span className="text-[11px] font-semibold">{r.info}</span>
          <span className="text-[11px] font-semibold">{r.place}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <p className="rounded-xl border border-brand-300 bg-white py-2.5 text-center text-xs font-bold text-brand-600">{r.pass}</p>
        <p className="btn-jelly rounded-xl py-2.5 text-center text-xs font-bold text-white">{r.ok}</p>
      </div>
    </Phone>
  );
}

function Confirm() {
  const c = SAMPLE_CONFIRM;

  return (
    <Phone label="매칭 희망 확인 화면 예시">
      <div className="-mx-4 -mt-9 -mb-5 flex flex-1 items-center justify-center rounded-[2rem] bg-black/50 p-4">
        <div className="flex w-full flex-col items-center gap-2.5 rounded-2xl bg-white px-4 pt-5 pb-4 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-2xl">💗</span>
          <p className="text-sm font-extrabold text-zinc-900">{c.title}</p>
          <p className="text-[11px] leading-relaxed text-zinc-600">{c.message}</p>
          <div className="mt-1 grid w-full grid-cols-2 gap-2">
            <span className="rounded-xl border border-brand-300 py-2 text-xs font-bold text-brand-600">{c.cancel}</span>
            <span className="btn-jelly rounded-xl py-2 text-xs font-bold text-white">{c.confirm}</span>
          </div>
        </div>
      </div>
    </Phone>
  );
}

function Contact() {
  const c = SAMPLE_CONTACT;

  return (
    <Phone label="연락처 공개 화면 예시">
      <Push title={c.push.title} body={c.push.body} />
      <p className="text-base font-extrabold text-zinc-900">{c.title}</p>
      <div className="flex items-center gap-3">
        <Image src={c.photo} alt="" width={48} height={48} className="size-12 shrink-0 rounded-full object-cover object-[center_25%]" />
        <div className="flex flex-col">
          <span className="text-sm font-extrabold text-zinc-900">{c.name}</span>
          <span className="text-[11px] text-zinc-500">{c.info}</span>
        </div>
      </div>
      <div className="rounded-2xl border-2 border-brand-300 bg-brand-50 px-3 py-4 text-center">
        <p className="text-[11px] font-semibold text-brand-700">{c.notice}</p>
        <p className="mt-1 text-xl font-extrabold text-zinc-900">{c.phone}</p>
        <p className="mt-1 text-[10px] font-semibold text-brand-600">{c.copy}</p>
        <p className="mt-1 text-[10px] text-zinc-500">{c.terms}</p>
      </div>
    </Phone>
  );
}

const FLOW: { label: string; screen: ReactNode }[] = [
  { label: "꼭 지킬 조건을 직접 골라요",      screen: <Picks /> },
  { label: "운영진이 소개하면 알림이 와요",    screen: <Pushes /> },
  { label: "홈에서 한눈에 확인해요",           screen: <Home /> },
  { label: "프로필을 보고 마음을 정해요",      screen: <Received /> },
  { label: "매칭 희망은 한 번 더 확인해요",    screen: <Confirm /> },
  { label: "서로 원할 때만 연락처가 공개돼요", screen: <Contact /> },
];

export function ServiceScreens() {
  return (
    <ScreenSwiper>
      {FLOW.map((f, i) => (
        <div key={f.label}>
          {f.screen}
          <p className="mt-3 flex items-center justify-center gap-2 text-center text-sm font-bold text-zinc-800">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-extrabold text-brand-700">{i + 1}</span>
            {f.label}
          </p>
        </div>
      ))}
    </ScreenSwiper>
  );
}
