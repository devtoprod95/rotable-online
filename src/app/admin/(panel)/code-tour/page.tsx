import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { DocBody, DocPart as Part } from "@/shared/components/admin/DocLayout";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import {
  ADOPTED_PATTERNS,
  CODE_FINDING,
  DEPENDENCY_RULES,
  EXAMPLE_FLOW,
  LARAVEL_MAP,
  NEXT_BASICS,
  REQUEST_FLOW,
} from "@/features/admin/domain/architecture";

export const metadata: Metadata = { title: "코드 따라가기" };

const TOC = [
  { id: "find",    title: "화면에서 코드 찾기" },
  { id: "next",    title: "Next.js 파일 이름 읽기" },
  { id: "flow",    title: "요청이 지나가는 길" },
  { id: "example", title: "화면 하나 따라가 보기" },
  { id: "laravel", title: "라라벨과 비교" },
  { id: "rules",   title: "새 코드를 넣을 때" },
  { id: "pattern", title: "채택한 패턴" },
] as const;

/**
 * 코드를 따라가며 파악하는 방법(최고관리자): 화면 주소에서 파일 찾기 → 파일 이름 읽기 → 요청 흐름 → 실제 화면 하나 → 라라벨 비교 → 규칙.
 * 내용은 features/admin/domain/architecture.ts 에서 읽는다. 디렉터리 구조는 구조 안내(/admin/architecture).
 */
export default function CodeTourPage() {
  return (
    <AdminPage title="코드 따라가기" breadcrumb={[{ label: "시스템" }, { label: "기술" }, { label: "코드 따라가기" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <CodeTourBody />
      </Suspense>
    </AdminPage>
  );
}

async function CodeTourBody() {
  await requireAdminPage("super");

  return (
    <DocBody toc={TOC} intro={<>처음 보는 화면을 고쳐야 할 때 <b>1번부터 순서대로</b> 따라가면 돼요. 라라벨을 아신다면 5번 표를 먼저 봐도 좋아요.</>}>
      <Part id="find" no={1} title="화면에서 코드 찾기" lead="고칠 화면의 주소나 버튼에서 출발해 파일을 찾는 순서예요.">
        <Table head={["찾고 싶은 것", "찾는 법", "예"]}>
          {CODE_FINDING.map((r) => (
            <tr key={r.want}>
              <td className="fw-bold">{r.want}</td>
              <td>{r.how}</td>
              <td><code>{r.example}</code></td>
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

      <Part id="flow" no={3} title="요청이 지나가는 길" lead="위에서 아래로만 불러요. 아래 계층이 위 계층을 부르지 않아요.">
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

      <Part id="laravel" no={5} title="라라벨과 비교" lead="라라벨의 계층이 이 프로젝트에서 어디에 있는지 대응시킨 표예요.">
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

      <Part id="rules" no={6} title="새 코드를 넣을 때" lead="새 코드를 넣을 때 지킬 규칙이에요.">
        <ul className="mb-3 d-flex flex-column gap-2">
          {DEPENDENCY_RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
        <div className="alert alert-warning mb-0">
          <b>라라벨과 다른 점.</b> 서비스 계층을 항상 거치지는 않아요. 단순한 조회·저장은 <code>route.ts</code> 나 <code>page.tsx</code> 가 저장소를 바로 불러요. 환불·지급처럼 여러 단계가 이어지는 처리는 서비스로 빼는 것이 목표이고, 아직 <code>route.ts</code> 안에 단계가 흩어진 곳이 있어요.
        </div>
      </Part>

      <Part id="pattern" no={7} title="채택한 패턴" lead="특정 정식 아키텍처를 그대로 따른 것이 아니라, Next.js 에서 흔한 기능 단위 구조에 가벼운 계층 규칙을 얹은 모양이에요.">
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
