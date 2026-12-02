import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { totalPagesOf } from "@/lib/pagination";

/** 관리자 화면 공통 조각(Tabler 클래스). 관리자 스타일은 여기와 AdminModal, AdminSidebar 에서만 정의한다. */

/** 페이지 제목 줄 + 본문 영역. 제목은 데이터와 상관없이 바로 그려지고, 본문의 데이터 부분만 각 페이지가 Suspense 로 감싼다. */
export function AdminPage({
  title,
  pretitle,
  description,
  actions,
  children,
}: {
  title:        string;
  pretitle?:    string;
  description?: string;
  actions?:     ReactNode;
  children:     ReactNode;
}) {
  return (
    <>
      <div className="page-header d-print-none">
        <div className="container-xl">
          <div className="row g-2 align-items-center">
            <div className="col">
              {pretitle ? <div className="page-pretitle">{pretitle}</div> : null}
              <h2 className="page-title">{title}</h2>
              {description ? <p className="adm-page-desc">{description}</p> : null}
            </div>
            {actions ? <div className="col-12 col-md-auto ms-md-auto d-print-none d-flex gap-2">{actions}</div> : null}
          </div>
        </div>
      </div>
      <div className="page-body">
        <div className="container-xl">{children}</div>
      </div>
    </>
  );
}

export function FormField({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <label className="form-label">{label}</label>
      {children}
      {hint ? <small className="form-hint">{hint}</small> : null}
    </div>
  );
}

/** 접근 가능/불가 칩. 권한 미리보기·매트릭스에서 쓴다. */
export function AccessChip({ label, on }: { label: string; on: boolean }) {
  return (
    <span className={"adm-chip" + (on ? "" : " adm-chip-off")}>
      <i className={`ti ti-${on ? "check" : "minus"}`} />
      {label}
    </span>
  );
}

/** 목록이 비었을 때. */
export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {message ? <p className="empty-subtitle text-secondary">{message}</p> : null}
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="card">
      <div className="card-body placeholder-glow">
        <span className="placeholder col-12 mb-3" />
        <span className="placeholder col-10 mb-3" />
        <span className="placeholder col-8" />
      </div>
    </div>
  );
}

/** 목록 아래 쪽 이동(카드 푸터). 현재 쪽 앞뒤 2쪽과 처음·끝을 보여 준다. hrefFor 는 쪽 번호를 받아 주소를 돌려준다. */
export function Pagination({ page, total, size, hrefFor }: { page: number; total: number; size: number; hrefFor: (page: number) => string }) {
  const last  = totalPagesOf(total, size);
  const from  = total === 0 ? 0 : (page - 1) * size + 1;
  const to    = Math.min(page * size, total);
  const pages = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, last])].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);

  return (
    <div className="card-footer d-flex flex-column flex-md-row align-items-md-center gap-2">
      <p className="m-0 text-secondary small">
        총 <b>{total}</b>건 · {from}–{to}
      </p>
      <ul className="pagination m-0 ms-md-auto flex-wrap">
        <li className={"page-item" + (page <= 1 ? " disabled" : "")}>
          <Link className="page-link" href={hrefFor(Math.max(1, page - 1))} aria-label="이전">
            <i className="ti ti-chevron-left" />
          </Link>
        </li>
        {pages.map((n, i) => (
          <Fragment key={n}>
            {i > 0 && n - pages[i - 1] > 1 ? (
              <li className="page-item disabled">
                <span className="page-link">…</span>
              </li>
            ) : null}
            <li className={"page-item" + (n === page ? " active" : "")}>
              <Link className="page-link" href={hrefFor(n)}>
                {n}
              </Link>
            </li>
          </Fragment>
        ))}
        <li className={"page-item" + (page >= last ? " disabled" : "")}>
          <Link className="page-link" href={hrefFor(Math.min(last, page + 1))} aria-label="다음">
            <i className="ti ti-chevron-right" />
          </Link>
        </li>
      </ul>
    </div>
  );
}
