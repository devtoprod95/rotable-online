import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IntroHistoryLegend } from "@/features/introduction/components/IntroHistoryLegend";
import { IntroHistoryTable } from "@/features/introduction/components/IntroHistoryTable";
import { GenderBadge } from "@/features/member/components/GenderBadge";
import { MemberStatusBadge } from "@/features/member/components/MemberStatusBadge";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PAGE_SIZE, buildQuery, parsePage, pick } from "@/shared/lib/pagination";
import { getMemberIntroSummary, listIntroductionHistory } from "@/features/introduction/server/repository";
import { findMemberForAdmin } from "@/features/member/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "회원 소개·매칭 이력" };

/** received = 이 회원이 소개받은 기록, matched = 그중 매칭 성사, introduced = 이 회원이 다른 회원에게 소개된 기록 */
const TABS = [
  { value: "received",   label: "받은 소개",    icon: "inbox" },
  { value: "matched",    label: "매칭 성사",    icon: "heart-handshake" },
  { value: "introduced", label: "소개된 이력",  icon: "send" },
] as const;

const SORT_FILTER = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
] as const;

export default function AdminMemberHistoryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="소개·매칭 이력" breadcrumb={[{ label: "회원" }, { label: "회원 관리", href: "/admin/members" }, { label: "소개·매칭 이력" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <MemberHistory params={params} searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

function Stat({ label, value, icon, hint }: { label: string; value: number; icon: string; hint?: string }) {
  return (
    <div className="col-6 col-md-4 col-xl">
      <div className="card card-sm">
        <div className="card-body py-2">
          <div className="text-secondary small"><i className={`ti ti-${icon} me-1`} />{label}</div>
          <div className="fs-2 fw-bold" title={hint}>{value}</div>
        </div>
      </div>
    </div>
  );
}

async function MemberHistory({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage(ADMIN_PAGE.INTRODUCE);

  const id     = Number((await params).id);
  const member = Number.isInteger(id) && id > 0 ? await findMemberForAdmin(id) : null;
  if (member === null) {
    notFound();
  }

  const query = await searchParams;
  const tab   = pick(query.tab, TABS.map((t) => t.value), "received");
  const sort  = pick(query.sort, SORT_FILTER.map((f) => f.value), "newest");
  const [summary, result] = await Promise.all([
    getMemberIntroSummary(id),
    listIntroductionHistory({
      searchType:  "member",
      q:           "",
      response:    null,
      matchedOnly: tab === "matched",
      memberId:    tab === "introduced" ? undefined : id,
      targetId:    tab === "introduced" ? id : undefined,
      sort,
      page:        parsePage(query.page),
      size:        PAGE_SIZE,
    }),
  ]);
  const base   = `/admin/members/${id}/history`;
  const offset = (result.page - 1) * result.size;
  const rowNo  = (index: number): number => (sort === "newest" ? result.total - offset - index : offset + index + 1);

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body d-flex flex-wrap align-items-center gap-2">
          <span className="fs-3 fw-bold">{member.name}</span>
          <MemberStatusBadge status={member.status} />
          <GenderBadge gender={member.gender} />
          <span>{member.birthYear}년생 · {member.region}</span>
          <Link href={`/admin/members/${id}`} className="btn btn-outline-secondary btn-sm ms-auto">
            <i className="ti ti-user me-1" />회원 상세
          </Link>
        </div>
      </div>

      <div className="row g-2">
        <Stat label="받은 소개" value={summary.received} icon="inbox" />
        <Stat label="OK" value={summary.ok} icon="heart" hint="이 회원이 OK 한 소개" />
        <Stat label="패스" value={summary.pass} icon="x" hint="이 회원이 패스한 소개" />
        <Stat label="답 대기" value={summary.waiting} icon="clock" hint="아직 답하지 않은 소개" />
        <Stat label="매칭 성사" value={summary.matched} icon="heart-handshake" hint="서로 매칭 희망한 수" />
        <Stat label="소개된 횟수" value={summary.introduced} icon="send" hint="다른 회원에게 소개된 수" />
        <Stat label="받은 매칭 희망" value={summary.gotOk} icon="thumb-up" hint="소개된 회원 중 매칭 희망을 받은 수" />
      </div>

      <div className="card">
        {/* PC: 탭 오른쪽에 정렬. 모바일: 탭(3개를 같은 폭으로) 아래에 정렬 한 줄 */}
        <div className="card-header adm-list-head">
          <ul className="nav nav-tabs card-header-tabs adm-history-tabs">
            {TABS.map((t) => (
              <li key={t.value} className="nav-item">
                <Link href={`${base}${buildQuery({ tab: t.value === "received" ? undefined : t.value, sort: sort === "newest" ? undefined : sort })}`} className={`nav-link${tab === t.value ? " active" : ""}`}>
                  <i className={`ti ti-${t.icon} me-1`} />{t.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="adm-list-actions">
            <IntroHistoryLegend />
            <div className="adm-list-sort"><SortSelect action={base} value={sort} options={SORT_FILTER} /></div>
          </div>
        </div>
        {result.items.length === 0 ? (
          <div className="card-body"><EmptyState title="이력이 없어요" /></div>
        ) : (
          <IntroHistoryTable items={result.items} hide={tab === "introduced" ? "target" : "member"} rowNo={rowNo} />
        )}
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `${base}${buildQuery({ tab: tab === "received" ? undefined : tab, sort: sort === "newest" ? undefined : sort, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
