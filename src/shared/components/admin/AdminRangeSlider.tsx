"use client";

import { useRef, type PointerEvent } from "react";

const THUMB_HALF = 14; // 손잡이 반지름(px). 손잡이 중심은 양쪽 14px 안쪽에서 움직인다.

export type AdminRange = [number, number];

/**
 * 관리자용 두 손잡이 범위 슬라이더. 회원 가입 화면의 RangeSlider 와 같은 동작(양 끝값 = 제한 없음, "상관없음" 체크,
 * 막대를 눌러도 가까운 손잡이가 이동)이고, 모양만 관리자(Tabler) 스타일이다. 값은 부모가 들고 있다(제어 컴포넌트).
 * format 을 주면 숫자 대신 그 이름으로 보여 준다(학력·연봉처럼 level 이 1, 2, 3… 인 선택지).
 */
export function AdminRangeSlider({
  label,
  min,
  max,
  unit = "",
  format,
  value,
  defaultRange,
  onChange,
}: {
  label:        string;
  min:          number;
  max:          number;
  unit?:        string;
  format?:      (n: number) => string;
  value:        AdminRange;
  defaultRange: AdminRange; // "상관없음"을 풀었을 때 처음 잡히는 범위
  onChange:     (value: AdminRange) => void;
}) {
  const [low, high] = value;
  const isAny       = low === min && high === max;
  const percent     = (n: number) => ((n - min) / (max - min)) * 100;
  const trackRef    = useRef<HTMLDivElement>(null);
  const dragRef     = useRef<"low" | "high" | null>(null);

  function valueAt(clientX: number): number {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) {
      return min;
    }

    const ratio = Math.min(1, Math.max(0, (clientX - rect.left - THUMB_HALF) / (rect.width - THUMB_HALF * 2)));

    return min + Math.round(ratio * (max - min));
  }

  function moveThumb(thumb: "low" | "high", next: number) {
    onChange(thumb === "low" ? [Math.min(next, high), high] : [low, Math.max(next, low)]);
  }

  // 손잡이(input)를 직접 누른 경우는 브라우저 기본 동작에 맡기고, 막대를 누른 경우만 처리한다.
  function onTrackPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.target instanceof HTMLInputElement) {
      return;
    }

    const next  = valueAt(e.clientX);
    const thumb = Math.abs(next - low) < Math.abs(next - high) || next < low ? "low" : "high";
    dragRef.current = thumb;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveThumb(thumb, next);
  }

  const show = (n: number) => (format ? format(n) : `${n}${unit}`);

  let text = low === high ? show(low) : `${show(low)} ~ ${show(high)}`;
  if (isAny) {
    text = "상관없음";
  } else if (low === min) {
    text = `${show(high)} 이하`;
  } else if (high === max) {
    text = `${show(low)} 이상`;
  }

  return (
    <div className="mb-3">
      <div className="d-flex align-items-center justify-content-between gap-3 mb-1">
        <label className="form-label m-0">{label}</label>
        <label className="form-check m-0">
          <input type="checkbox" className="form-check-input" checked={isAny} onChange={(e) => onChange(e.target.checked ? [min, max] : defaultRange)} />
          <span className="form-check-label">상관없음</span>
        </label>
      </div>
      <div className={"fw-bold mb-1 " + (isAny ? "text-secondary" : "text-primary")}>{text}</div>

      <div
        ref={trackRef}
        className="adm-range"
        onPointerDown={onTrackPointerDown}
        onPointerMove={(e) => dragRef.current !== null && moveThumb(dragRef.current, valueAt(e.clientX))}
        onPointerUp={() => (dragRef.current = null)}
        onPointerCancel={() => (dragRef.current = null)}
      >
        <div className="adm-range-track">
          {isAny ? null : <div className="adm-range-fill" style={{ left: `${percent(low)}%`, right: `${100 - percent(high)}%` }} />}
        </div>
        <input
          type="range"
          aria-label={`${label} 최소`}
          min={min}
          max={max}
          value={low}
          onChange={(e) => onChange([Math.min(Number(e.target.value), high), high])}
          style={{ zIndex: low >= max - 1 ? 3 : 1 }}
        />
        <input
          type="range"
          aria-label={`${label} 최대`}
          min={min}
          max={max}
          value={high}
          onChange={(e) => onChange([low, Math.max(Number(e.target.value), low)])}
          style={{ zIndex: 2 }}
        />
      </div>
      <div className="d-flex justify-content-between text-secondary small" style={{ margin: "0 14px" }}>
        <span>{show(min)}</span>
        <span>{show(max)}</span>
      </div>
    </div>
  );
}
