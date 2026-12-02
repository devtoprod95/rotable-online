"use client";

export type Range = [number, number];

/**
 * 두 손잡이 범위 슬라이더. 양 끝값은 '제한 없음'을 뜻하고, 둘 다 끝이면 '상관없음'이다.
 * 서버로는 끝값이 아닌 쪽만 `${name}Min` / `${name}Max` 로 보낸다. (끝값이면 빈 값 = 제한 없음)
 * '상관없음' 체크를 켜면 전체 범위로 고정하고, 끄면 defaultRange 로 돌아간다.
 */
export function RangeSlider({
  name,
  min,
  max,
  unit,
  value,
  defaultRange,
  onChange,
}: {
  name:         string;
  min:          number;
  max:          number;
  unit:         string;
  value:        Range;
  defaultRange: Range;
  onChange:     (value: Range) => void;
}) {
  const [low, high] = value;
  const isAny       = low === min && high === max;
  const percent     = (n: number) => ((n - min) / (max - min)) * 100;

  let label = `${low}~${high}${unit}`;
  if (isAny) {
    label = "상관없음";
  } else if (low === min) {
    label = `${high}${unit} 이하`;
  } else if (high === max) {
    label = `${low}${unit} 이상`;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className={"text-lg font-extrabold " + (isAny ? "text-zinc-400" : "text-brand-600")}>{label}</p>
        <label className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50 has-[:checked]:font-semibold has-[:checked]:text-brand-700">
          <input
            type="checkbox"
            checked={isAny}
            onChange={(e) => onChange(e.target.checked ? [min, max] : defaultRange)}
          />
          상관없음
        </label>
      </div>

      {/* 손잡이 중심은 양쪽 14px 안쪽에서 움직이므로, 막대도 같은 폭(mx-3.5)에 그린다. */}
      <div className={"dual-range relative h-7 " + (isAny ? "opacity-50" : "")}>
        <div className="absolute inset-x-3.5 top-1/2 h-1.5 -translate-y-1/2">
          <div className="absolute inset-0 rounded-full bg-zinc-200" />
          {isAny ? null : (
            <div
              className="absolute inset-y-0 rounded-full bg-brand-400"
              style={{ left: `${percent(low)}%`, right: `${100 - percent(high)}%` }}
            />
          )}
        </div>
        <input
          type="range"
          aria-label={`${unit} 최소`}
          min={min}
          max={max}
          value={low}
          disabled={isAny}
          onChange={(e) => onChange([Math.min(Number(e.target.value), high), high])}
          style={{ zIndex: low >= max - 1 ? 3 : 1 }}
        />
        <input
          type="range"
          aria-label={`${unit} 최대`}
          min={min}
          max={max}
          value={high}
          disabled={isAny}
          onChange={(e) => onChange([low, Math.max(Number(e.target.value), low)])}
          style={{ zIndex: 2 }}
        />
      </div>
      <div className="mx-3.5 flex justify-between text-xs text-zinc-400">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
      <input type="hidden" name={`${name}Min`} value={low === min ? "" : low} />
      <input type="hidden" name={`${name}Max`} value={high === max ? "" : high} />
    </div>
  );
}
