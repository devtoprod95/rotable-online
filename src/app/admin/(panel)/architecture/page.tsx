import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import {
  ADOPTED_PATTERNS,
  DEPENDENCY_RULES,
  EXAMPLE_FLOW,
  FEATURE_FOLDERS,
  FEATURES,
  LARAVEL_MAP,
  NEXT_BASICS,
  REQUEST_FLOW,
  TOP_FOLDERS,
} from "@/features/admin/domain/architecture";

export const metadata: Metadata = { title: "구조 안내" };

const TOC = [
  { id: "pattern",  title: "채택한 패턴" },
  { id: "next",     title: "Next.js 파일 이름 읽기" },
  { id: "laravel",  title: "라라벨과 비교" },
  { id: "example",  title: "화면 하나 따라가 보기" },
  { id: "top",      title: "최상위 폴더" },
  { id: "features", title: "기능별 역할" },
  { id: "inside",   title: "기능 폴더 안의 구성" },
  { id: "flow",     title: "요청이 지나가는 길" },
  { id: "rules",    title: "의존 규칙과 현재 한계" },
] as const;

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
    <>
      {/* 모바일: 위쪽에 붙는 가로 목차 */}
      <nav className="adm-policy-chips d-lg-none" aria-label="목차">
        {TOC.map((item) => (
          <a key={item.id} href={`#${item.id}`} className="btn btn-sm btn-outline-secondary text-nowrap">{item.title}</a>
        ))}
      </nav>

      <div className="row g-4">
        {/* PC: 오른쪽에 고정된 목차 */}
        <div className="col-lg-3 d-none d-lg-block order-lg-2">
          <nav className="adm-policy-toc card" aria-label="목차">
            <div className="card-body p-2">
              <div className="text-secondary small fw-bold px-2 pt-1 pb-2">목차</div>
              {TOC.map((item, i) => (
                <a key={item.id} href={`#${item.id}`} className="adm-policy-toc-link">
                  <span className="adm-policy-toc-no">{i + 1}</span>
                  {item.title}
                </a>
              ))}
            </div>
          </nav>
        </div>

        <div className="col-12 col-lg-9 d-flex flex-column gap-4 order-lg-1">
          <p className="text-secondary mb-0">
            <i className="ti ti-info-circle me-1" aria-hidden="true" />
            코드는 <b>기능 단위</b>로 묶여 있어요. 한 기능을 고칠 때는 <code>src/features/&lt;기능&gt;/</code> 폴더만 열면 돼요. 라라벨을 아신다면 3번 표부터 보세요.
          </p>

          <Part id="pattern" no={1} title="채택한 패턴" lead="특정 정식 아키텍처를 그대로 따른 것이 아니라, Next.js 에서 흔한 기능 단위 구조에 가벼운 계층 규칙을 얹은 모양이에요.">
            <Table head={["패턴", "채택", "이 프로젝트에서는"]}>
              {ADOPTED_PATTERNS.map((p) => (
                <tr key={p.name}>
                  <td className="fw-bold">{p.name}</td>
                  <td className="text-nowrap">
                    <span className={`badge ${p.level === "채택" ? "bg-green-lt" : p.level === "일부" ? "bg-yellow-lt" : "bg-secondary-lt"}`}>{p.level}</span>
                  </td>
                  <td className="text-secondary">{p.how}</td>
                </tr>
              ))}
            </Table>
          </Part>

          <Part id="next" no={2} title="Next.js 파일 이름 읽기" lead="Next.js 는 파일·폴더 이름이 곧 동작이에요. 이름만 알면 어디가 무슨 역할인지 보여요.">
            <Table head={["파일·폴더", "뜻", "라라벨로 치면"]}>
              {NEXT_BASICS.map((r) => (
                <tr key={r.name}>
                  <td className="text-nowrap"><code>{r.name}</code></td>
                  <td>{r.meaning}</td>
                  <td className="text-secondary">{r.laravel}</td>
                </tr>
              ))}
            </Table>
          </Part>

          <Part id="laravel" no={3} title="라라벨과 비교" lead="라라벨의 계층이 이 프로젝트에서 어디에 있는지 대응시킨 표예요.">
            <Table head={["라라벨", "여기서는", "위치", "참고"]}>
              {LARAVEL_MAP.map((r) => (
                <tr key={r.laravel}>
                  <td className="fw-bold">{r.laravel}</td>
                  <td>{r.here}</td>
                  <td><code>{r.where}</code></td>
                  <td className="text-secondary">{r.note}</td>
                </tr>
              ))}
            </Table>
            <div className="alert alert-info mt-3 mb-0">
              <b>가장 헷갈리는 점.</b> 컨트롤러(<code>route.ts</code>)는 <code>features</code> 가 아니라 <code>app</code> 에 있어요. Next.js 는 <code>app</code> 안의 파일 경로로 주소를 정해서, 라라벨의 <code>routes/</code> 와 컨트롤러가 한 파일로 합쳐진 모양이에요. <code>features</code> 에는 서비스·저장소·규칙·화면 조각이 있어요.
            </div>
          </Part>

          <Part id="example" no={4} title="화면 하나 따라가 보기" lead="회원의 “프로필 공개 설정” 화면(/me/visibility)이 열리고 저장되기까지 거치는 파일이에요.">
            <Table head={["단계", "파일", "하는 일"]}>
              {EXAMPLE_FLOW.map((r, i) => (
                <tr key={r.step}>
                  <td className="text-nowrap fw-bold">{i + 1}. {r.step}</td>
                  <td><code>{r.file}</code></td>
                  <td>{r.does}</td>
                </tr>
              ))}
            </Table>
          </Part>

          <Part id="top" no={5} title="최상위 폴더" lead="src 아래와 프로젝트 루트의 큰 폴더예요.">
            <Table head={["폴더", "역할"]}>
              {TOP_FOLDERS.map((f) => (
                <tr key={f.name}>
                  <td className="text-nowrap"><i className={`ti ti-${f.icon} me-2 text-primary`} aria-hidden="true" /><code>{f.name}</code></td>
                  <td>{f.holds}</td>
                </tr>
              ))}
            </Table>
          </Part>

          <Part id="features" no={6} title="기능별 역할" lead="기능 폴더마다 맡은 일, 소유한 DB 테이블, 연결된 화면·API 예요.">
            <div className="row g-3">
              {FEATURES.map((f) => (
                <div key={f.key} className="col-12 col-md-6">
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
          </Part>

          <Part id="inside" no={7} title="기능 폴더 안의 구성" lead="모든 기능 폴더가 같은 모양이에요. 필요한 하위 폴더만 있어요.">
            <Table head={["폴더", "들어가는 것", "규칙"]}>
              {FEATURE_FOLDERS.map((f) => (
                <tr key={f.name}>
                  <td className="text-nowrap"><i className={`ti ti-${f.icon} me-2 text-primary`} aria-hidden="true" /><code>{f.name}</code></td>
                  <td>{f.holds}</td>
                  <td className="text-secondary">{f.rule}</td>
                </tr>
              ))}
            </Table>
          </Part>

          <Part id="flow" no={8} title="요청이 지나가는 길" lead="위에서 아래로만 불러요. 아래 계층이 위 계층을 부르지 않아요.">
            <Table head={["계층", "위치", "하는 일"]}>
              {REQUEST_FLOW.map((step, i) => (
                <tr key={step.layer}>
                  <td className="text-nowrap fw-bold">{i + 1}. {step.layer}</td>
                  <td><code>{step.where}</code></td>
                  <td>{step.does}</td>
                </tr>
              ))}
            </Table>
          </Part>

          <Part id="rules" no={9} title="의존 규칙과 현재 한계" lead="새 코드를 넣을 때 지킬 규칙이에요.">
            <ul className="mb-3 d-flex flex-column gap-2">
              {DEPENDENCY_RULES.map((rule) => <li key={rule}>{rule}</li>)}
            </ul>
            <div className="alert alert-warning mb-0">
              <b>라라벨과 다른 점.</b> 서비스 계층을 항상 거치지는 않아요. 단순한 조회·저장은 <code>route.ts</code> 나 <code>page.tsx</code> 가 저장소를 바로 불러요. 환불·지급처럼 여러 단계가 이어지는 처리는 서비스로 빼는 것이 목표이고, 아직 <code>route.ts</code> 안에 단계가 흩어진 곳이 있어요.
            </div>
          </Part>
        </div>
      </div>
    </>
  );
}

function Part({ id, no, title, lead, children }: { id: string; no: number; title: string; lead: string; children: ReactNode }) {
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

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="table-responsive">
      <table className="table table-vcenter card-table">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
