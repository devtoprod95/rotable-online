import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 text-base text-zinc-900 outline-none " +
  "placeholder:text-zinc-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100";

export const primaryButtonClass =
  "btn-jelly w-full rounded-2xl px-4 py-3.5 text-base font-bold text-white transition " +
  "active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButtonClass =
  "w-full rounded-2xl border border-brand-300 bg-white px-4 py-3.5 text-center text-base font-bold text-brand-600 transition " +
  "hover:bg-brand-50 active:scale-[0.99]";

export const chipClass =
  "flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-sm " +
  "has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700";

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label:     string;
  error?:    string;
  hint?:     string;
  children:  ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-semibold text-zinc-700">{label}</label>
      {children}
      {hint && !error ? <p className="text-xs whitespace-pre-line text-zinc-500">{hint}</p> : null}
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export function Section({
  title,
  description,
  step,
  children,
}: {
  title:        string;
  description?: string;
  step?:        number;
  children:     ReactNode;
}) {
  return (
    <section className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3">
        {step !== undefined ? (
          <span className="btn-jelly flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white">
            {step}
          </span>
        ) : null}
        <div>
          <h2 className="text-lg font-bold text-zinc-900">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-zinc-500">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

export const radioClass = chipClass.replace("rounded-full", "rounded-2xl") + " gap-2 px-4 py-3 text-base";

/** 두 가지 중 하나를 고르는 라디오(자차·자가, 선호 조건의 상관없음/있는 분만). */
export function PairRadios({ name, options, defaultValue }: { name: string; options: readonly { value: string; label: string }[]; defaultValue?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <label key={o.value} className={radioClass}>
          <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} /> {o.label}
        </label>
      ))}
    </div>
  );
}
