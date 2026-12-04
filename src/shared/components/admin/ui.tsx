import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { totalPagesOf } from "@/shared/lib/pagination";

/** 관리자 화면 공통 조각(Tabler 클래스). 관리자 스타일은 여기와 AdminModal, AdminSidebar 에서만 정의한다. */

export interface Crumb {
  label: string;
  href?: string; // 없으면 링크 없는 글자(현재 위치·묶음 이름)
}

/**
 * 페이지 제목 줄 + 본문 영역. 왼쪽에 제목, 오른쪽에 메뉴 깊이(예: 관리자 / 관리자 목록)를 보여 준다.
 * 제목 줄은 데이터와 상관없이 바로 그리고, 데이터가 필요한 본문만 각 페이지가 Suspense 로 감싼다.
 */
export function AdminPage({ title, breadcrumb, children }: { title: string; breadcrumb: Crumb[]; children: ReactNode }) {
  return (
    <>
      <div className="page-header d-print-none">
        <div className="container-xl">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
            <h2 className="page-title mb-0">{title}</h2>
            <ol className="breadcrumb mb-0 ms-md-auto">
              {breadcrumb.map((crumb, i) => (
                <li key={crumb.label} className={"breadcrumb-item" + (i === breadcrumb.length - 1 ? " active" : "")}>
                  {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <div className="page-body">
        <div className="container-xl">{children}</div>
      </div>
    </>
  );
}

/** 상세·폼 화면의 구역 카드. 구역마다 아이콘과 제목을 붙여 위에서 아래로 내용이 구분되어 보이게 한다. */
export function Section({ title, icon, children, footer, fill = false, action }: { title: string; icon: string; children: ReactNode; footer?: ReactNode; fill?: boolean; action?: ReactNode }) {
  return (
    <section className={fill ? "card h-100" : "card"}>
      <div className="card-header">
        <h3 className="card-title">
          <i className={`ti ti-${icon} me-2 text-primary`} />
          {title}
        </h3>
        {action ? <div className="card-actions">{action}</div> : null}
      </div>
      <div className="card-body">{children}</div>
      {footer ? <div className="card-footer">{footer}</div> : null}
    </section>
  );
}

/**
 * 화면 아래 버튼 줄. 안의 버튼들이 줄 전체를 똑같이 나눠 가진다(둘이면 50%씩, 셋이면 33%씩). 좁은 화면에서는 위아래로 쌓여 각각 꽉 찬다.
 * 상세·폼 화면의 [삭제] [뒤로가기] [저장]은 항상 이 줄에 둔다.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="adm-actions">{children}</div>;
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

/** 목록·상세를 불러오는 자리. 빈 자리만 그리고 정중앙 스피너(NavigationLoading)를 켠다. */
export function TableSkeleton() {
  return <LoadingMark />;
}

/**
 * 목록 아래 쪽 이동(카드 푸터). 왼쪽에 "총 N건 · 범위", 쪽 번호는 같은 줄 가운데에 둔다(작은 화면에서는 위아래로 쌓는다).
 * 현재 쪽 앞뒤 2쪽과 처음·끝을 보여 주고, 좁은 화면에서는 앞뒤 1쪽만 남긴다. hrefFor 는 쪽 번호를 받아 주소를 돌려준다.
 */
/**
 * bare 이면 card-footer 틀 없이 그린다(Section 의 footer 처럼 이미 틀이 있는 곳에 넣을 때).
 * keepScroll 이면 쪽을 옮겨도 화면 위치를 그대로 둔다(서버 대시보드처럼 목록이 화면 중간에 있을 때).
 */
export function Pagination({ page, total, size, hrefFor, bare = false, keepScroll = false }: { page: number; total: number; size: number; hrefFor: (page: number) => string; bare?: boolean; keepScroll?: boolean }) {
  const last  = totalPagesOf(total, size);
  const from  = total === 0 ? 0 : (page - 1) * size + 1;
  const to    = Math.min(page * size, total);
  const pages = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, last])].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);

  return (
    <div className={bare ? undefined : "card-footer"}>
      <div className="row align-items-center g-2">
        <div className="col-12 col-md-4 text-center text-md-start">
          <span className="text-secondary small">
            총 <b>{total}</b>건 · {from}–{to}
          </span>
        </div>
        <div className="col-12 col-md-4">
          <ul className="pagination m-0 flex-wrap justify-content-center">
            <li className={"page-item" + (page <= 1 ? " disabled" : "")}>
              <Link className="page-link" href={hrefFor(Math.max(1, page - 1))} scroll={!keepScroll} aria-label="이전">
                <i className="ti ti-chevron-left" />
              </Link>
            </li>
            {pages.map((n, i) => {
              const near = Math.abs(n - page) <= 1 || n === 1 || n === last;

              return (
                <Fragment key={n}>
                  {i > 0 && n - pages[i - 1] > 1 ? (
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                  ) : null}
                  <li className={"page-item" + (n === page ? " active" : "") + (near ? "" : " d-none d-sm-block")}>
                    <Link className="page-link" href={hrefFor(n)} scroll={!keepScroll}>
                      {n}
                    </Link>
                  </li>
                </Fragment>
              );
            })}
            <li className={"page-item" + (page >= last ? " disabled" : "")}>
              <Link className="page-link" href={hrefFor(Math.min(last, page + 1))} scroll={!keepScroll} aria-label="다음">
                <i className="ti ti-chevron-right" />
              </Link>
            </li>
          </ul>
        </div>
        <div className="d-none d-md-block col-md-4" />
      </div>
    </div>
  );
}
