import { PUSH_CONDITIONS } from "@/features/push/domain/push";

/**
 * 알림을 받을 수 있는 조건과 기기별로 켜는 방법. 문구의 원본은 PUSH_CONDITIONS.
 * defaultOpen: 처음부터 펼쳐 둘지(앱 설치 · 알림 설정 화면은 펼친다).
 */
export function PushConditions({ defaultOpen = false }: { defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-2xl bg-zinc-50 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-extrabold text-zinc-700">
        🔔 알림을 받으려면
        <span aria-hidden="true" className="text-zinc-400 transition group-open:rotate-90">›</span>
      </summary>
      <div className="mt-3 flex flex-col gap-4">
        {PUSH_CONDITIONS.map((c) => (
          <div key={c.id} id={c.id} className="scroll-mt-20 text-sm leading-relaxed">
            <p className="font-extrabold text-brand-700">{c.device}</p>
            <p className="mt-0.5 text-xs text-zinc-500">{c.summary}</p>
            <ol className="mt-2 flex flex-col gap-1.5">
              {c.steps.map((step, i) => (
                <li key={step} className="flex gap-2 text-zinc-700">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </details>
  );
}
