import type { ReactNode } from "react";
import { MobileToc, type TocItem } from "@/shared/components/admin/MobileToc";

export { CodeBlock } from "@/shared/components/admin/CodeBlock";

/**
 * 관리자 안내 문서 화면(시스템 > 기술의 구조 안내·Prisma 사용법)의 공통 틀.
 * PC: 왼쪽 본문 + 오른쪽 고정 목차. 모바일: 위쪽에 붙는 접이식 목차(MobileToc) + 본문 한 열.
 */
export function DocBody({ toc, intro, children }: { toc: readonly TocItem[]; intro?: ReactNode; children: ReactNode }) {
  return (
    <>
      <MobileToc items={toc} />

      <div className="row g-4">
        <div className="col-lg-3 d-none d-lg-block order-lg-2">
          <nav className="adm-policy-toc card" aria-label="목차">
            <div className="card-body p-2">
              <div className="text-secondary small fw-bold px-2 pt-1 pb-2">목차</div>
              {toc.map((item, i) => (
                <a key={item.id} href={`#${item.id}`} className="adm-policy-toc-link">
                  <span className="adm-policy-toc-no">{i + 1}</span>
                  {item.title}
                </a>
              ))}
            </div>
          </nav>
        </div>

        <div className="col-12 col-lg-9 d-flex flex-column gap-4 order-lg-1">
          {intro !== undefined ? (
            <p className="text-secondary mb-0">
              <i className="ti ti-info-circle me-1" aria-hidden="true" />
              {intro}
            </p>
          ) : null}
          {children}
        </div>
      </div>
    </>
  );
}

/** 번호가 붙은 절 하나. id 는 목차 링크(#id)와 같다. */
export function DocPart({ id, no, title, lead, children }: { id: string; no: number; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} className="card adm-policy-part">
      <div className="card-body">
        <h2 className="adm-policy-title">
          <span className="adm-policy-no">{no}</span>
          {title}
        </h2>
        <p className="adm-policy-lead">{lead}</p>
        {children}
      </div>
    </section>
  );
}
