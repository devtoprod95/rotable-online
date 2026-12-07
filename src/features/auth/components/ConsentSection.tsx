"use client";

import Link from "next/link";
import { CONSENT_ITEMS, type ConsentKind } from "@/features/auth/domain/consents";

/**
 * 가입 동의. 항목별로 체크하고, '전체 동의'로 한 번에 체크할 수 있다. (법상 항목을 구분해 각각 동의받는다)
 * 체크한 항목마다 hidden input(name="consents")을 내보내 서버가 필수 항목을 다시 확인한다.
 */
export function ConsentSection({
  value,
  onChange,
  error,
}: {
  value:    ConsentKind[];
  onChange: (value: ConsentKind[]) => void;
  error?:   string;
}) {
  const allKinds = CONSENT_ITEMS.map((c) => c.kind);
  const allOn    = allKinds.every((k) => value.includes(k));

  function toggle(kind: ConsentKind) {
    onChange(value.includes(kind) ? value.filter((k) => k !== kind) : [...value, kind]);
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-3 rounded-2xl border-2 border-brand-200 bg-brand-50 px-4 py-3.5 text-base font-bold text-zinc-900 has-[:checked]:border-brand-400">
        <input type="checkbox" checked={allOn} onChange={() => onChange(allOn ? [] : allKinds)} className="size-5 accent-brand-500" />
        전체 동의
      </label>

      <ul className="flex flex-col divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
        {CONSENT_ITEMS.map((item) => (
          <li key={item.kind} className="px-4 py-3">
            <div className="flex items-center gap-3">
              <input
                id={`consent-${item.kind}`}
                type="checkbox"
                checked={value.includes(item.kind)}
                onChange={() => toggle(item.kind)}
                className="size-5 shrink-0 accent-brand-500"
              />
              <label htmlFor={`consent-${item.kind}`} className="flex-1 text-sm font-semibold text-zinc-800">
                <span className={item.required ? "text-brand-600" : "text-zinc-400"}>[{item.required ? "필수" : "선택"}]</span> {item.title}
              </label>
            </div>
            {item.body ? (
              <details className="group mt-2 ml-8">
                <summary className="w-fit cursor-pointer list-none text-xs font-semibold text-zinc-500 underline underline-offset-2">
                  <span className="group-open:hidden">내용 보기</span>
                  <span className="hidden group-open:inline">접기</span>
                </summary>
                <dl className="mt-2 flex flex-col gap-2 rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600">
                  {item.body.map((row) => (
                    <div key={row.label}>
                      <dt className="font-bold text-zinc-700">{row.label}</dt>
                      <dd>{row.text}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            ) : null}
          </li>
        ))}
      </ul>

      {/* 새 탭으로 열어 쓰던 가입 내용이 사라지지 않게 한다 */}
      <p className="text-xs text-zinc-500">
        전문은{" "}
        <Link href="/terms" target="_blank" className="font-semibold text-brand-700 underline underline-offset-2">이용약관</Link>과{" "}
        <Link href="/privacy" target="_blank" className="font-semibold text-brand-700 underline underline-offset-2">개인정보처리방침</Link>에서 볼 수 있어요.
      </p>

      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      {value.map((kind) => (
        <input key={kind} type="hidden" name="consents" value={kind} />
      ))}
    </div>
  );
}
