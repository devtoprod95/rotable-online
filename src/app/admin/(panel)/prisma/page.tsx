import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { CodeBlock, DocBody, DocPart } from "@/shared/components/admin/DocLayout";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { PRISMA_SECTIONS, PRISMA_TOC } from "@/features/admin/domain/prisma-guide";

export const metadata: Metadata = { title: "Prisma 사용법" };

/**
 * Prisma 로 CRUD 하는 법(최고관리자). 내용은 features/admin/domain/prisma-guide.ts 에서 읽는다.
 * 예시마다 같은 일을 하는 Eloquent 코드와, 이 프로젝트에서 실제로 쓰는 파일을 붙인다.
 */
export default function PrismaGuidePage() {
  return (
    <AdminPage title="Prisma 사용법" breadcrumb={[{ label: "시스템" }, { label: "기술" }, { label: "Prisma 사용법" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <PrismaGuideBody />
      </Suspense>
    </AdminPage>
  );
}

async function PrismaGuideBody() {
  await requireAdminPage("super");

  return (
    <DocBody toc={PRISMA_TOC} intro={<>DB 는 <b>Prisma</b> 로 읽고 써요. 라라벨의 Eloquent 와 비슷하지만 모델 클래스가 없고, 결과는 그냥 데이터예요. 예시 아래의 회색 줄이 같은 일을 하는 Eloquent 코드예요.</>}>
      {PRISMA_SECTIONS.map((section, i) => (
        <DocPart key={section.id} id={section.id} no={i + 1} title={section.title} lead={section.lead}>
          <div className="d-flex flex-column gap-3">
            {section.examples.map((ex) => (
              <div key={ex.title}>
                <div className="fw-bold mb-1">{ex.title}</div>
                <CodeBlock code={ex.code} />
                {ex.laravel ? (
                  <div className="adm-code-laravel"><span className="badge bg-red-lt me-1">Eloquent</span><code>{ex.laravel}</code></div>
                ) : null}
                {ex.note ? <div className="text-secondary small mt-1">{ex.note}</div> : null}
              </div>
            ))}
            {section.where ? (
              <div className="small text-secondary"><i className="ti ti-file-code me-1" aria-hidden="true" />실제 코드: <code>{section.where}</code></div>
            ) : null}
          </div>
        </DocPart>
      ))}
    </DocBody>
  );
}
