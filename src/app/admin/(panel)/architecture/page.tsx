import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, Section, TableSkeleton } from "@/shared/components/admin/ui";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { DEPENDENCY_RULES, FEATURE_FOLDERS, FEATURES, REQUEST_FLOW, TOP_FOLDERS } from "@/features/admin/domain/architecture";

export const metadata: Metadata = { title: "구조 안내" };

/**
 * 코드 폴더 구조·기능별 역할·요청 흐름 안내(최고관리자). 내용은 features/admin/domain/architecture.ts 에서 읽는다.
 * 폴더를 바꾸면 그 파일과 docs/dev-patterns.md 의 "디렉터리 규칙"을 함께 고친다.
 */
export default function ArchitecturePage() {
  // 로그인 확인(쿠키)은 요청 때만 할 수 있으므로 Suspense 안에서 한다(Cache Components).
  return (
    <AdminPage title="구조 안내" breadcrumb={[{ label: "시스템" }, { label: "구조 안내" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <ArchitectureBody />
      </Suspense>
    </AdminPage>
  );
}

async function ArchitectureBody() {
  await requireAdminPage("super");

  return (
    <div className="d-flex flex-column gap-4">
      <p className="text-secondary mb-0">
        <i className="ti ti-info-circle me-1" aria-hidden="true" />
        코드는 <b>기능 단위</b>로 묶여 있어요. 한 기능을 고칠 때는 <code>src/features/&lt;기능&gt;/</code> 폴더만 열면 돼요.
      </p>

      <Section title="최상위 폴더" icon="folders">
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>폴더</th><th>역할</th></tr></thead>
            <tbody>
              {TOP_FOLDERS.map((f) => (
                <tr key={f.name}>
                  <td className="text-nowrap"><i className={`ti ti-${f.icon} me-2 text-primary`} aria-hidden="true" /><code>{f.name}</code></td>
                  <td>{f.holds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="기능별 역할" icon="packages">
        <div className="row g-3">
          {FEATURES.map((f) => (
            <div key={f.key} className="col-12 col-md-6 col-xl-4">
              <div className="card h-100">
                <div className="card-body d-flex flex-column gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <i className={`ti ti-${f.icon} text-primary fs-2`} aria-hidden="true" />
                    <div>
                      <div className="fw-bold">{f.name}</div>
                      <code className="small">features/{f.key}/</code>
                    </div>
                  </div>
                  <div>{f.role}</div>
                  <div className="small">
                    <span className="text-secondary">DB 테이블 </span>
                    {f.tables.length === 0 ? <span className="text-secondary">없음</span> : f.tables.map((t) => <code key={t} className="me-2">{t}</code>)}
                  </div>
                  <div className="small">
                    <span className="text-secondary">화면·API </span>
                    {f.routes.map((r) => <code key={r} className="me-2">{r}</code>)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="기능 폴더 안의 구성" icon="folder-code">
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>폴더</th><th>들어가는 것</th><th>규칙</th></tr></thead>
            <tbody>
              {FEATURE_FOLDERS.map((f) => (
                <tr key={f.name}>
                  <td className="text-nowrap"><i className={`ti ti-${f.icon} me-2 text-primary`} aria-hidden="true" /><code>{f.name}</code></td>
                  <td>{f.holds}</td>
                  <td className="text-secondary">{f.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="요청이 지나가는 길" icon="arrows-right">
        <div className="table-responsive">
          <table className="table table-vcenter card-table">
            <thead><tr><th>계층</th><th>위치</th><th>하는 일</th></tr></thead>
            <tbody>
              {REQUEST_FLOW.map((step, i) => (
                <tr key={step.layer}>
                  <td className="text-nowrap fw-bold">{i + 1}. {step.layer}</td>
                  <td><code>{step.where}</code></td>
                  <td>{step.does}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="의존 규칙" icon="topology-star-3">
        <ul className="mb-0 d-flex flex-column gap-2">
          {DEPENDENCY_RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </Section>
    </div>
  );
}
