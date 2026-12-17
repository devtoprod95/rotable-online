"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { buildQuery } from "@/shared/lib/pagination";

export interface FilterOption {
  value: string;
  label: string;
}

/** 상세 필터 한 항목. 첫 옵션(보통 "전체")이 기본값이고, 기본값이면 주소에 남기지 않는다. */
export interface FilterGroup {
  name:    string;
  label:   string;
  options: FilterOption[];
  section: string; // 상세 필터 안의 묶음 이름(기본 정보 · 이용 현황 · 활동 · 선호)
  outside?: boolean; // true = 상세 필터에는 넣지 않고 빠른 필터로만 켠다(적용된 조건에는 보인다)
}

/** 자주 쓰는 조건. 누르면 그 값으로 켜지고, 다시 누르면 꺼진다. */
export interface QuickFilter {
  name:  string;
  value: string;
  label: string;
  icon:  string;
}

/**
 * 목록 검색(회원 목록·소개 이력). 모든 조건은 주소(?q=&status=…)에 담겨 새로고침·공유해도 유지되고, 바꾸면 1쪽으로 돌아간다.
 * - 검색창 하나: 이름·휴대폰·#회원번호를 섞어 여러 개(쉼표·띄어쓰기). 모양으로 구분한다(서버 searchTermWhere).
 * - 빠른 필터: 자주 쓰는 조건을 버튼 한 번으로 켜고 끈다(모바일은 가로로 밀어 본다).
 * - 상세 필터: 항목마다 선택지를 알약 버튼으로 모두 펼쳐 보여 준다(드롭다운 없이 한눈에). 모바일은 아래에서 올라오는 시트로 연다.
 * - 적용된 조건: 켜진 조건을 목록 위에 보여 주고 하나씩 끈다.
 */
export function MemberSearch({ action, values, groups, quick, placeholder = "이름 · 휴대폰 · #회원번호 (여러 명은 쉼표로)" }: { action: string; values: Record<string, string>; groups: FilterGroup[]; quick: QuickFilter[]; placeholder?: string }) {
  const router                     = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery]          = useState(values.q ?? "");
  const [open, setOpen]            = useState(false);

  const defaults = Object.fromEntries(groups.map((g) => [g.name, g.options[0].value]));
  const isOn     = (name: string, value: string) => (values[name] ?? defaults[name] ?? "") === value;

  /** 조건 하나를 바꾼 주소. 기본값·빈 값은 주소에서 뺀다. 쪽은 1로 돌아간다. */
  const hrefWith = (patch: Record<string, string | undefined>): string => {
    const next: Record<string, string | undefined> = { ...values, ...patch, page: undefined };

    for (const [name, value] of Object.entries(next)) {
      if (value === undefined || value === "" || value === defaults[name]) {
        delete next[name];
      }
    }

    return `${action}${buildQuery(next)}`;
  };

  const detailGroups = groups.filter((g) => !g.outside);
  const activeGroups = groups.filter((g) => values[g.name] !== undefined && values[g.name] !== g.options[0].value);
  const activeQuick  = quick.filter((f) => values[f.name] === f.value && !activeGroups.some((g) => g.name === f.name));
  const activeCount  = activeGroups.length + (values.q ? 1 : 0);
  const detailActive = activeGroups.filter((g) => !g.outside).length;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(() => router.push(hrefWith({ q: query.trim() || undefined }), { scroll: false }));
  }

  const pill = (on: boolean) => `btn btn-sm ${on ? "btn-primary" : "btn-outline-secondary"} text-nowrap`;

  const details = (
    <div className="d-flex flex-column gap-3">
      {[...new Set(detailGroups.map((g) => g.section))].map((section) => (
        <div key={section}>
          <div className="adm-ms-section">{section}</div>
          <div className="d-flex flex-column gap-2">
            {detailGroups.filter((g) => g.section === section).map((group) => (
              <div key={group.name} className="adm-ms-row">
                <div className="adm-ms-label">{group.label}</div>
                <div className="d-flex flex-wrap gap-1">
                  {group.options.map((option) => (
                    <Link key={option.value} href={hrefWith({ [group.name]: option.value })} scroll={false} prefetch={false} className={pill(isOn(group.name, option.value))} aria-pressed={isOn(group.name, option.value)}>
                      {option.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="card">
      <div className="card-body d-flex flex-column gap-3">
        <form onSubmit={onSubmit} className="d-flex gap-2" role="search">
          <div className="input-icon flex-fill">
            <span className="input-icon-addon"><i className="ti ti-search" aria-hidden="true" /></span>
            <input
              className="form-control"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              aria-label="회원 검색"
              maxLength={50}
            />
          </div>
          <button type="submit" className="btn btn-primary text-nowrap" disabled={pending}>검색</button>
        </form>

        <div className="adm-ms-quick" aria-label="빠른 필터">
          {quick.map((f) => {
            const on = values[f.name] === f.value;

            return (
              <Link key={`${f.name}-${f.value}`} href={hrefWith({ [f.name]: on ? undefined : f.value })} scroll={false} prefetch={false} className={pill(on)} aria-pressed={on}>
                <i className={`ti ti-${f.icon} me-1`} aria-hidden="true" />{f.label}
              </Link>
            );
          })}
          <button type="button" className={`btn btn-sm text-nowrap ${open ? "btn-dark" : "btn-outline-dark"}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            <i className="ti ti-adjustments-horizontal me-1" aria-hidden="true" />상세 필터{detailActive > 0 ? ` (${detailActive})` : ""}
          </button>
        </div>

        {/* PC: 카드 안에서 펼친다 */}
        {open ? <div className="d-none d-md-block border-top pt-3">{details}</div> : null}

        {activeCount + activeQuick.length > 0 ? (
          <div className="d-flex flex-wrap align-items-center gap-1">
            <span className="text-secondary small me-1">적용된 조건</span>
            {values.q ? (
              <Link href={hrefWith({ q: undefined })} scroll={false} className="badge bg-primary-lt text-decoration-none" onClick={() => setQuery("")}>검색: {values.q} ✕</Link>
            ) : null}
            {activeGroups.map((g) => (
              <Link key={g.name} href={hrefWith({ [g.name]: undefined })} scroll={false} className="badge bg-primary-lt text-decoration-none">
                {g.label}: {g.options.find((o) => o.value === values[g.name])?.label ?? values[g.name]} ✕
              </Link>
            ))}
            <Link href={`${action}${buildQuery({ sort: values.sort })}`} scroll={false} className="btn btn-sm btn-link text-secondary" onClick={() => setQuery("")}>모두 지우기</Link>
          </div>
        ) : null}
      </div>

      {/* 모바일: 아래에서 올라오는 시트 */}
      {open ? (
        <div className="d-md-none">
          <div className="adm-ms-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="adm-ms-sheet" role="dialog" aria-modal="true" aria-label="상세 필터">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="fw-bold">상세 필터</span>
              <button type="button" className="btn-close" aria-label="닫기" onClick={() => setOpen(false)} />
            </div>
            <div className="adm-ms-sheet-body">{details}</div>
            <div className="d-grid gap-2 pt-2" style={{ gridTemplateColumns: "1fr 2fr" }}>
              <Link href={`${action}${buildQuery({ sort: values.sort, q: values.q })}`} scroll={false} className="btn btn-outline-secondary">초기화</Link>
              <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>결과 보기</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
