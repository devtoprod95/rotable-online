import type { Metadata } from "next";
import Link from "next/link";
import { InstallGuide } from "@/features/pwa/components/InstallGuide";
import { PushConditions } from "@/features/push/components/PushConditions";
import { PushToggle } from "@/features/push/components/PushToggle";
import { PUSH_KIND, PUSH_MESSAGE } from "@/features/push/domain/push";

export const metadata: Metadata = { title: "홈 화면 추가 · 알림 설정" };

/** 알림을 보내는 때(목록). 문구의 원본은 PUSH_MESSAGE. */
const NOTIFY_LIST = [PUSH_KIND.INTRODUCTION, PUSH_KIND.CHOSEN_ME, PUSH_KIND.MUTUAL, PUSH_KIND.CONTACT_OPEN, PUSH_KIND.DEADLINE_SOON].map((kind) => PUSH_MESSAGE[kind].title);

/** 앱 설치와 알림 받기의 자세한 안내. 홈의 짧은 카드와 내 정보에서 들어온다. */
export default function AppSetupPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">홈 화면 추가 · 알림 설정</h1>

      {/* 알림 받기와 홈 화면 추가는 한 카드에 둔다(아이폰은 홈 화면에 추가해야 알림을 받으므로 함께 해야 한다). 자세한 순서는 아래 카드. */}
      <section className="card-soft flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">🔔 알림 받기 · 📌 홈 화면에 추가</h2>
        <p className="text-sm leading-relaxed text-zinc-600">운영진이 고른 새로운 소개는 언제 도착할지 몰라요. 알림을 켜 두면 이런 소식을 바로 알려 드려요.</p>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs font-semibold text-zinc-700">
          {NOTIFY_LIST.map((title) => <li key={title} className="rounded-xl bg-brand-50 px-2.5 py-2">{title}</li>)}
        </ul>
        <PushToggle />

        <div className="mt-1 flex flex-col gap-2 border-t border-zinc-100 pt-4">
          <p className="text-sm leading-relaxed text-zinc-600"><b className="text-zinc-800">앱을 다운로드 받는게 아니에요.  아이폰은 홈 화면에 추가해야 알림을 받을 수 있어요.</b></p>
          <InstallGuide />
        </div>
      </section>

      <section className="card-soft rounded-3xl bg-white p-2">
        <PushConditions defaultOpen />
      </section>

      <Link href="/me" className="text-center text-sm font-semibold text-brand-600">
        ← 내 정보로
      </Link>
    </>
  );
}
