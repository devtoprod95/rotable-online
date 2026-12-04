"use client";

const chipBase = "rounded-full border px-3.5 py-2 text-sm transition ";
const chipOn   = "border-brand-400 bg-brand-50 font-semibold text-brand-700";
const chipOff  = "border-zinc-200 bg-white text-zinc-600";

/**
 * 여러 개를 고르는 칩. 선택한 값마다 hidden input 을 내보낸다.
 * anyLabel 을 주면 '상관없음' 칩이 앞에 붙는다. 아무것도 고르지 않은 상태(빈 배열)가 곧 상관없음이다.
 * max 를 주면 그 개수까지만 고를 수 있다.
 */
export function MultiChips({
  name,
  options,
  value,
  onChange,
  anyLabel,
  max,
}: {
  name:      string;
  options:   readonly string[];
  value:     string[];
  onChange:  (value: string[]) => void;
  anyLabel?: string;
  max?:      number;
}) {
  function toggle(option: string) {
    if (value.includes(option)) {
      onChange(value.filter((v) => v !== option));
    } else if (max === undefined || value.length < max) {
      onChange([...value, option]);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {anyLabel ? (
        <button
          type="button"
          onClick={() => onChange([])}
          aria-pressed={value.length === 0}
          className={chipBase + (value.length === 0 ? chipOn : chipOff)}
        >
          {anyLabel}
        </button>
      ) : null}
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => toggle(option)}
          aria-pressed={value.includes(option)}
          className={chipBase + (value.includes(option) ? chipOn : chipOff)}
        >
          {option}
        </button>
      ))}
      {value.map((v) => (
        <input key={v} type="hidden" name={name} value={v} />
      ))}
    </div>
  );
}
