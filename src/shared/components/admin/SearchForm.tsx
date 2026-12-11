"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";
import { CollapsibleCard } from "@/shared/components/admin/CollapsibleCard";
import { HintTip } from "@/shared/components/admin/HintTip";

export interface SearchOption {
  value: string;
  label: string;
}

/** 상태·성별·권한처럼 정해진 값(enum)으로 거르는 필터. 라디오로 보여 주고, 고르면 바로 검색한다. 첫 항목(전체)이 기본값이다. */
export interface SearchFilter {
  name:    string;
  label:   string;
  value:   string;
  options: SearchOption[];
  hint?:   string;  // 있으면 라벨 옆에 물음표가 붙고, 마우스를 올리면 이 설명이 보인다
  select?: boolean; // true 면 라디오 대신 드롭다운으로 보여 준다(필터가 많거나 선택지가 많을 때). 같은 줄에 나란히 놓인다
}

/**
 * 접고 펼칠 수 있는 목록 검색 카드.
 * - 위: enum 필터(라디오). 고르는 즉시 그 조건으로 다시 조회한다.
 * - 맨 아래 한 줄: [검색 조건 select] [검색어] [초기화] [검색] 이 한 세트. (검색어는 버튼이나 Enter 로 검색)
 * 값은 주소(?type=&q=&status=…)에 담겨 새로고침해도 유지되고, 검색하면 1쪽으로 돌아간다.
 * keep 은 검색폼 밖에서 정한 주소 값(매출의 날짜 범위 ?from=&to= 등)이다. 검색·초기화해도 그대로 둔다.
 */
export function SearchForm({
  action,
  searchTypes,
  type,
  q,
  placeholder,
  filters = [],
  sort,
  keep = {},
}: {
  action:      string;
  searchTypes: SearchOption[];
  type:        string;
  q:           string;
  placeholder: string;
  filters?:    SearchFilter[];
  sort?:       string;
  keep?:       Record<string, string>;
}) {
  const router                     = useRouter();
  const [pending, startTransition] = useTransition();

  const hasSearch = q !== "" || filters.some((f) => f.value !== f.options[0]?.value);
  const dirty     = hasSearch || sort !== undefined;
  const keepQuery = new URLSearchParams(keep).toString();
  const resetHref = keepQuery === "" ? action : `${action}?${keepQuery}`;

  /** 폼 값을 주소로 바꿔 이동한다. 기본값(전체)과 빈 검색어는 주소에서 뺀다. */
  function go(form: HTMLFormElement) {
    const data   = new FormData(form);
    const params = new URLSearchParams();

    for (const [key, value] of data.entries()) {
      const isDefault = filters.some((f) => f.name === key && f.options[0]?.value === value);

      if (typeof value === "string" && value !== "" && !isDefault) {
        params.set(key, value);
      }
    }

    const query = params.toString();
    startTransition(() => router.push(query === "" ? action : `${action}?${query}`, { scroll: false })); // 조건을 바꿔도 보던 위치를 유지한다
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    go(event.currentTarget);
  }

  // 조건이 바뀌면(주소가 바뀌어 새 값이 내려오면) 폼을 새로 그려서 입력 상태가 주소와 항상 같게 한다.
  const formKey = JSON.stringify([type, q, filters.map((f) => f.value)]);

  return (
    <CollapsibleCard
      title="검색"
      icon={<i className="ti ti-search me-2 text-primary" aria-hidden="true" />}
      storageKey={`admin.card.search:${action}`}
      defaultExpanded
      collapsedHint={hasSearch ? <span className="badge bg-primary-lt">검색 조건 적용 중</span> : null}
    >
      <form
        key={formKey}
        method="get"
        action={action}
        onSubmit={onSubmit}
        aria-busy={pending}
        className="adm-search row g-3"
        style={pending ? { opacity: 0.7 } : undefined}
      >
        {sort !== undefined ? <input type="hidden" name="sort" value={sort} /> : null}
        {Object.entries(keep).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}

        {filters.filter((f) => f.select).map((f) => (
          <div key={f.name} className="col-6 col-md-3 col-xl-2">
            <label className="form-label">{f.label}{f.hint ? <> <HintTip text={f.hint} /></> : null}</label>
            <select name={f.name} defaultValue={f.value} className="form-select" onChange={(e) => go(e.currentTarget.form as HTMLFormElement)}>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        ))}

        {filters.filter((f) => !f.select).map((f) => (
          <div key={f.name} className="col-12">
            <label className="form-label">{f.label}</label>
            <div className="form-selectgroup">
              {f.options.map((o) => (
                <label key={o.value} className="form-selectgroup-item">
                  <input
                    type="radio"
                    name={f.name}
                    value={o.value}
                    defaultChecked={o.value === f.value}
                    className="form-selectgroup-input"
                    onChange={(e) => go(e.currentTarget.form as HTMLFormElement)}
                  />
                  <span className="form-selectgroup-label">{o.label}</span>
                </label>
              ))}
            </div>
          </div>
        ))}

        {/* 검색 조건·검색어·버튼은 한 줄 세트로 맨 아래에 둔다 */}
        <div className="col-12">
          <div className="row g-3 align-items-end">
            <div className="col-12 col-md-4 col-lg-3">
              <label className="form-label">검색 조건</label>
              <select name="type" defaultValue={type} className="form-select">
                {searchTypes.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-8 col-lg-6">
              <label className="form-label">검색어</label>
              <div className="input-icon">
                <span className="input-icon-addon">
                  <i className="ti ti-search" />
                </span>
                <input type="search" name="q" defaultValue={q} placeholder={placeholder} className="form-control" maxLength={50} />
              </div>
            </div>
            <div className="col-12 col-lg-3 d-flex gap-2">
              {dirty ? (
                <Link href={resetHref} className="btn flex-fill">
                  초기화
                </Link>
              ) : null}
              <button type="submit" className="btn btn-primary flex-fill">
                검색
              </button>
            </div>
          </div>
        </div>
      </form>
    </CollapsibleCard>
  );
}
