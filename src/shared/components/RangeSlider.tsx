"use client";

import { useRef, type PointerEvent } from "react";

const THUMB_HALF = 14; // 손잡이 반지름(px). 손잡이 중심이 움직이는 구간은 양쪽 14px 안쪽이다.

export type Range = [number, number];

/**
 * 두 손잡이 범위 슬라이더. 양 끝값은 '제한 없음'을 뜻하고, 둘 다 끝이면 '상관없음'이다.
 * 서버로는 끝값이 아닌 쪽만 `${name}Min` / `${name}Max` 로 보낸다. (끝값이면 빈 값 = 제한 없음)
 * '상관없음'을 체크하면 전체 범위로 돌아가고, 체크를 풀면 defaultRange 로 바뀐다.
 * 상관없음 상태에서도 손잡이를 움직일 수 있고, 움직이면 범위가 생기면서 상관없음이 자동으로 풀린다.
 * 손잡이를 끌지 않고 막대의 아무 곳이나 눌러도 가까운 손잡이가 그 위치로 오고, 누른 채 움직이면 계속 따라온다.
 * format 을 주면 숫자 대신 그 이름으로 보여준다. (학력·연봉처럼 level 이 1, 2, 3… 인 선택지)
 */
export function RangeSlider({
  name,
  min,
  max,
  unit = "",
  format,
  value,
  defaultRange,
  onChange,
}: {
  name:         string;
  min:          number;
  max:          number;
  unit?:        string;
  format?:      (n: number) => string;
  value:        Range;
  defaultRange: Range;
  onChange:     (value: Range) => void;
}) {
  const [low, high] = value;
  const isAny       = low === min && high === max;
  const percent     = (n: number) => ((n - min) / (max - min)) * 100;
  const trackRef    = useRef<HTMLDivElement>(null);
  const dragRef     = useRef<"low" | "high" | null>(null);

  /** 화면 x 좌표를 슬라이더 값(정수 단계)으로 바꾼다. */
  function valueAt(clientX: number): number {
    const rect  = trackRef.current?.getBoundingClientRect();
    if (!rect) {
      return min;
    }
    const width = rect.width - THUMB_HALF * 2;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left - THUMB_HALF) / width));

    return min + Math.round(ratio * (max - min));
  }

  function moveThumb(thumb: "low" | "high", next: number) {
    onChange(thumb === "low" ? [Math.min(next, high), high] : [low, Math.max(next, low)]);
  }

  // 손잡이(input) 자체를 누른 경우는 브라우저 기본 동작에 맡기고, 막대를 누른 경우만 처리한다.
  function onTrackPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.target instanceof HTMLInputElement) {
      return;
    }

    const next  = valueAt(e.clientX);
    const thumb = Math.abs(next - low) < Math.abs(next - high) || (next < low) ? "low" : "high";
    dragRef.current = thumb;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveThumb(thumb, next);
  }

  function onTrackPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragRef.current !== null) {
      moveThumb(dragRef.current, valueAt(e.clientX));
    }
  }

  function onTrackPointerUp() {
    dragRef.current = null;
  }

  const show = (n: number) => (format ? format(n) : `${n}${unit}`);

  let label = low === high ? show(low) : `${show(low)} ~ ${show(high)}`;
  if (isAny) {
    label = "상관없음";
  } else if (low === min) {
    label = `${show(high)} 이하`;
  } else if (high === max) {
    label = `${show(low)} 이상`;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className={"text-base font-extrabold sm:text-lg " + (isAny ? "text-zinc-400" : "text-brand-600")}>{label}</p>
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
      <div
        ref={trackRef}
        className="dual-range relative h-7 cursor-pointer touch-none"
        onPointerDown={onTrackPointerDown}
        onPointerMove={onTrackPointerMove}
        onPointerUp={onTrackPointerUp}
        onPointerCancel={onTrackPointerUp}
      >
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
          aria-label={`${name} 최소`}
          min={min}
          max={max}
          value={low}
          onChange={(e) => onChange([Math.min(Number(e.target.value), high), high])}
          style={{ zIndex: low >= max - 1 ? 3 : 1 }}
        />
        <input
          type="range"
          aria-label={`${name} 최대`}
          min={min}
          max={max}
          value={high}
          onChange={(e) => onChange([low, Math.max(Number(e.target.value), low)])}
          style={{ zIndex: 2 }}
        />
      </div>
      <div className="mx-3.5 flex justify-between text-xs text-zinc-400">
        <span>{show(min)}</span>
        <span>{show(max)}</span>
      </div>
      <input type="hidden" name={`${name}Min`} value={low === min ? "" : low} />
      <input type="hidden" name={`${name}Max`} value={high === max ? "" : high} />
    </div>
  );
}
