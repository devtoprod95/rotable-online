"use client";

import "react-day-picker/style.css";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DayPicker, type DateRange } from "react-day-picker";
import { ko } from "react-day-picker/locale";

/** "2026-12-11" ↔ Date(그날 0시, 브라우저 시간). 값은 한국 시간 날짜 문자열로만 주고받는다. */
const toDate = (iso: string): Date => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const toIso  = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const label  = (iso: string): string => iso.replaceAll("-", ".");

/** 화면 폭이 md(768px) 이상인가. 데스크톱은 달력 두 달을 펼침 상자로, 모바일은 한 달을 아래에서 올라오는 시트로 보여 준다. */
function useWide(): boolean {
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const media  = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);

    return () => media.removeEventListener("change", update);
  }, []);

  return wide;
}

/**
 * 날짜 범위 선택(react-day-picker). 버튼에 지금 범위가 보이고, 누르면 달력이 열린다. 시작일 → 종료일을 차례로 누르고 [적용]하면 onChange 가 불린다.
 * 달 제목은 연도·월 드롭다운이라(captionLayout="dropdown") 지난해로도 화살표를 여러 번 누르지 않고 바로 간다. 연도는 minYear 부터 올해까지, 최근 연도가 위.
 * 누르는 순서는 라이브러리의 "가까운 끝을 옮기는" 규칙 대신 여기서 정한다: 첫 클릭은 항상 새 시작일, 다음 클릭은 종료일(시작일보다 앞이면 둘을 바꾼다).
 * 종료일을 고르는 동안 마우스를 올린 날까지 범위를 미리 칠해 보여 주고, 아래 [시작일] [종료일] 칸에서 지금 무엇을 고를 차례인지 강조한다.
 * max(오늘)보다 뒤 날짜는 고를 수 없고, 범위는 maxDays 일까지다. 색은 admin.css 의 --adm-primary 를 쓴다(.adm-rdp).
 * 데스크톱: 버튼 아래에 두 달짜리 펼침 상자. 모바일(375px): 버튼은 전체 폭, 달력은 화면 아래에서 올라오는 시트(한 달, 날짜 칸 40px 이상)와 아래 [취소] [적용].
 */
export function DateRangePicker({ from, to, max, maxDays = 366, minYear = 2025, onChange }: { from: string; to: string; max: string; maxDays?: number; minYear?: number; onChange: (from: string, to: string) => void }) {
  const wide                  = useWide();
  const [open, setOpen]       = useState(false);
  const [range, setRange]     = useState<DateRange | undefined>({ from: toDate(from), to: toDate(to) });
  const [month, setMonth]     = useState<Date>(toDate(to));
  const [step, setStep]       = useState<"start" | "end">("start"); // 다음 클릭이 시작일인가 종료일인가
  const [hover, setHover]     = useState<Date | undefined>(undefined);
  const [alignEnd, setAlignEnd] = useState(false); // 데스크톱 펼침 상자를 버튼 오른쪽 끝에 맞춰 왼쪽으로 펼치는가(오른쪽 공간이 모자랄 때)
  const anchor                = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || wide) {
      return;
    }

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // 모바일 시트가 열린 동안 뒤 화면이 스크롤되지 않게 한다

    return () => { document.body.style.overflow = prev; };
  }, [open, wide]);

  function show() {
    setRange({ from: toDate(from), to: toDate(to) });
    setStep("start");
    setHover(undefined);
    // 두 달 달력(약 640px)이 버튼 왼쪽 끝에서 오른쪽으로 다 들어가지 않으면 버튼 오른쪽 끝에 맞춰 왼쪽으로 펼친다.
    const rect = anchor.current?.getBoundingClientRect();
    setAlignEnd(rect !== undefined && rect.left + 660 > window.innerWidth);
    setMonth(wide ? new Date(toDate(to).getFullYear(), toDate(to).getMonth() - 1, 1) : toDate(to)); // 데스크톱은 종료일이 오른쪽 달에 오게
    setOpen(true);
  }

  function apply() {
    if (range?.from) {
      onChange(toIso(range.from), toIso(range.to ?? range.from)); // 시작일만 골랐으면 그 하루
    }
    setOpen(false);
  }

  /** 날짜를 눌렀을 때: 시작일 차례면 새 범위를 시작하고, 종료일 차례면 끝을 정한다. */
  function pick(day: Date) {
    if (step === "start" || range?.from === undefined) {
      setRange({ from: day, to: undefined });
      setStep("end");

      return;
    }

    const start = range.from;
    setRange(day < start ? { from: day, to: start } : { from: start, to: day });
    setStep("start");
    setHover(undefined);
  }

  // 종료일 차례: 시작일에서 maxDays 일을 넘는 날은 고를 수 없게 하고, 마우스를 올린 날까지 미리 칠한다.
  const choosingEnd = step === "end" && range?.from !== undefined;
  const limit       = choosingEnd ? { before: new Date(range.from!.getTime() - (maxDays - 1) * 86_400_000), after: new Date(Math.min(toDate(max).getTime(), range.from!.getTime() + (maxDays - 1) * 86_400_000)) } : null;
  const preview     = choosingEnd && hover !== undefined ? (hover < range.from! ? { from: hover, to: range.from! } : { from: range.from!, to: hover }) : undefined;
  const shown       = choosingEnd ? { from: range.from, to: undefined } : range;

  const calendar = (
    <DayPicker
      className="adm-rdp"
      mode="range"
      locale={ko}
      selected={shown}
      onSelect={(_, day) => pick(day)}
      onDayMouseEnter={(day) => choosingEnd && setHover(day)}
      onDayMouseLeave={() => setHover(undefined)}
      modifiers={preview ? { preview } : undefined}
      modifiersClassNames={{ preview: "adm-rdp-preview" }}
      month={month}
      onMonthChange={setMonth}
      numberOfMonths={wide ? 2 : 1}
      disabled={limit ? [{ after: toDate(max) }, { before: limit.before }, { after: limit.after }] : { after: toDate(max) }}
      captionLayout="dropdown"
      navLayout="around"
      reverseYears
      startMonth={new Date(minYear, 0, 1)}
      endMonth={toDate(max)}
      weekStartsOn={0}
      showOutsideDays={!wide}
    />
  );

  const slot = (name: string, value: Date | undefined, active: boolean) => (
    <div className={`flex-fill border rounded px-2 py-1 ${active ? "border-primary bg-primary-lt" : ""}`}>
      <div className="small text-secondary">{name}{active ? " · 지금 고를 차례" : ""}</div>
      <div className="fw-bold">{value ? label(toIso(value)) : "-"}</div>
    </div>
  );

  const footer = (
    <div className="border-top pt-2 mt-2 d-flex flex-column gap-2">
      <div className="d-flex gap-2">
        {slot("시작일", range?.from, step === "start")}
        {slot("종료일", choosingEnd ? hover : range?.to, step === "end")}
      </div>
      <div className="small text-secondary">{step === "start" ? "달력에서 시작일을 눌러 주세요." : "종료일을 눌러 주세요. 하루만 보려면 같은 날을 한 번 더 눌러요."}</div>
      <div className="d-flex gap-2">
        <button type="button" className="btn flex-fill" style={{ minHeight: "2.5rem" }} onClick={() => setOpen(false)}>취소</button>
        <button type="button" className="btn btn-primary flex-fill" style={{ minHeight: "2.5rem" }} disabled={!range?.from || choosingEnd} onClick={apply}>적용</button>
      </div>
    </div>
  );

  return (
    <div ref={anchor} className="position-relative">
      <button type="button" className="btn w-100 justify-content-start text-start" style={{ minHeight: "2.5rem" }} aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())}>
        <i className="ti ti-calendar me-2 text-primary" aria-hidden="true" />
        <span className="fw-bold">{from === to ? label(from) : `${label(from)} ~ ${label(to)}`}</span>
        <i className="ti ti-chevron-down ms-auto" aria-hidden="true" />
      </button>

      {open && wide ? (
        <>
          <div className="position-fixed top-0 start-0 w-100 h-100" style={{ zIndex: 1040 }} onClick={() => setOpen(false)} aria-hidden="true" />
          <div className={`card position-absolute mt-1 p-3 shadow ${alignEnd ? "end-0" : "start-0"}`} style={{ zIndex: 1041, width: "max-content", maxWidth: "calc(100vw - 2rem)" }} role="dialog" aria-label="날짜 범위 선택">
            {calendar}
            {footer}
          </div>
        </>
      ) : null}

      {open && !wide ? createPortal(
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-end" style={{ zIndex: 1060, background: "rgba(15, 23, 42, 0.45)" }} onClick={() => setOpen(false)}>
          <div className="w-100 bg-white p-3 adm-rdp-sheet" role="dialog" aria-modal="true" aria-label="날짜 범위 선택" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex align-items-center mb-2">
              <span className="fw-bold">기간 선택</span>
              <button type="button" className="btn-close ms-auto" aria-label="닫기" onClick={() => setOpen(false)} />
            </div>
            <div className="d-flex justify-content-center">{calendar}</div>
            {footer}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
