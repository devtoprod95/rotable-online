import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { CodeBlock, DocBody, DocPart as Part } from "@/shared/components/admin/DocLayout";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import {
  FEATURE_FOLDERS,
  FEATURES,
  PROJECT_TREE,
  TOP_FOLDERS,
} from "@/features/admin/domain/architecture";

export const metadata: Metadata = { title: "구조 안내" };

const TOC = [
  { id: "tree",     title: "한눈에 보기" },
  { id: "top",      title: "최상위 폴더" },
  { id: "inside",   title: "기능 폴더 안의 구성" },
  { id: "features", title: "기능별 역할" },
] as const;

/**
 * 핵심 디렉터리 구조만 보여 주는 안내(최고관리자). 내용은 features/admin/domain/architecture.ts 에서 읽는다.
 * 코드를 따라가 파악하는 방법(파일 이름 읽기·요청 흐름·라라벨 비교)은 코드 따라가기(/admin/code-tour)에 있다.
 * 폴더를 바꾸면 그 파일과 docs/dev-patterns.md 의 "디렉터리 규칙"을 함께 고친다.
 */
export default function ArchitecturePage() {
  // 로그인 확인(쿠키)은 요청 때만 할 수 있으므로 Suspense 안에서 한다(Cache Components).
  return (
    <AdminPage title="구조 안내" breadcrumb={[{ label: "시스템" }, { label: "기술" }, { label: "구조 안내" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <ArchitectureBody />
      </Suspense>
    </AdminPage>
  );
}

async function ArchitectureBody() {
  await requireAdminPage("super");

  return (
    <DocBody toc={TOC} intro={<>코드는 <b>기능 단위</b>로 묶여 있어요. 한 기능을 고칠 때는 <code>src/features/&lt;기능&gt;/</code> 폴더만 열면 돼요. 코드를 따라가며 읽는 방법은 <Link href="/admin/code-tour">코드 따라가기</Link>를 보세요.</>}>
      <Part id="tree" no={1} title="한눈에 보기" lead="자주 여는 폴더만 추린 모양이에요.">
        <CodeBlock code={PROJECT_TREE} />
      </Part>

      <Part id="top" no={2} title="최상위 폴더" lead="src 아래와 프로젝트 루트의 큰 폴더예요.">
        <Table head={["폴더", "역할"]}>
          {TOP_FOLDERS.map((f) => (
            <tr key={f.name}>
              <td className="text-nowrap"><i className={`ti ti-${f.icon} me-2 text-primary`} aria-hidden="true" /><code>{f.name}</code></td>
              <td>{f.holds}</td>
            </tr>
          ))}
        </Table>
      </Part>

      <Part id="inside" no={3} title="기능 폴더 안의 구성" lead="모든 기능 폴더가 같은 모양이에요. 필요한 하위 폴더만 있어요.">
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

      <Part id="features" no={4} title="기능별 역할" lead="기능 폴더마다 맡은 일, 소유한 DB 테이블, 연결된 화면·API 예요.">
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
    </DocBody>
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
