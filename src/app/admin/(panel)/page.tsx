import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { TrafficSummary } from "@/features/marketing/components/TrafficParts";
import { TrafficChart } from "@/features/marketing/components/TrafficChart";
import { TrafficRangePicker } from "@/features/marketing/components/TrafficRangePicker";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { ACTIVE_MEMBER_STATUSES, MEMBER_STATUS, MEMBER_STATUS_LABEL } from "@/features/member/domain/member-options";
import { countMemberTodos, countMembersByStatus, countRejoinedMembers } from "@/features/member/server/repository";
import { chartPresets, parseChartRange, parseTrafficPeriod, periodSince } from "@/features/marketing/domain/traffic-source";
import { getTrafficBySource, getTrafficSeries } from "@/features/marketing/server/traffic";
import { canAccess, requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "대시보드" };

export default function AdminDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="대시보드" breadcrumb={[{ label: "대시보드" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/**
 * 대시보드: 회원 수(심사 대기 · 승인 완료 · 활동 회원), 처리할 일(소개 필요 · 재승인 요청), 유입 경로 요약(최고관리자, 기간 선택). 메뉴 바로가기는 왼쪽 메뉴가 맡는다.
 * 모바일(375px): 회원 수 3칸 한 줄, 처리할 일 2칸 한 줄, 유입 경로는 경로마다 한 줄(방문자·가입·결제 숫자 3칸).
 */
async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin           = await requireAdminPage(null);
  const canMembers      = canAccess(admin, ADMIN_PAGE.MEMBERS);
  const [counts, todos, rejoined] = canMembers ? await Promise.all([countMembersByStatus(), countMemberTodos(), countRejoinedMembers()]) : [null, null, null];
  await connection(); // 유입 경로 기간(현재 시각)을 요청 때 계산한다
  const period          = parseTrafficPeriod((await searchParams).days); // 유입 경로 기간: 오늘(기본) · 최근 7일 · 최근 30일 · 이번 달 · 전체
  const traffic         = admin.isSuper ? await getTrafficBySource(periodSince(period)) : null;
  const params          = await searchParams;
  const range           = parseChartRange(params.from, params.to); // 차트 날짜 범위(위 기간 탭과 따로)
  const series          = admin.isSuper ? await getTrafficSeries(range.since, range.until) : null;
  const presets         = chartPresets();

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body d-flex align-items-center gap-3 p-3 p-md-4">
          <span className="adm-me-avatar" style={{ width: "3rem", height: "3rem" }} aria-hidden="true">
            {admin.name.slice(0, 1)}
          </span>
          <div>
            <div className="fw-bold fs-3 text-reset text-break">{admin.name}님, 안녕하세요</div>
            <div className="text-secondary">{admin.isSuper ? "최고관리자 권한으로 로그인했어요." : "허용된 메뉴만 보여요."}</div>
          </div>
        </div>
      </div>

      {counts !== null && (
        <div className="row row-cards g-2 g-md-3">
          <Stat label={MEMBER_STATUS_LABEL[MEMBER_STATUS.PENDING]} value={counts[MEMBER_STATUS.PENDING]} href="/admin/members?status=pending" icon="user-question" tone="yellow" />
          <Stat label={MEMBER_STATUS_LABEL[MEMBER_STATUS.ACTIVE]}  value={counts[MEMBER_STATUS.ACTIVE]}  href="/admin/members?status=active"  icon="user-check"    tone="green" />
          <Stat label="활동 회원" value={ACTIVE_MEMBER_STATUSES.reduce((sum, status) => sum + counts[status], 0)} href="/admin/members?status=all" icon="users" tone="primary" />
          {/* 정지·탈퇴·재가입. 이름은 회원 상태 이름(MEMBER_STATUS_LABEL)과 같다. 탈퇴 회원 화면은 최고관리자만 열 수 있어 다른 관리자에게는 숫자만 보인다. */}
          <Stat label={MEMBER_STATUS_LABEL[MEMBER_STATUS.SUSPENDED]} value={counts[MEMBER_STATUS.SUSPENDED]} href="/admin/members?status=suspended" icon="user-off" tone="red" />
          <Stat label={MEMBER_STATUS_LABEL[MEMBER_STATUS.WITHDRAWN]} value={counts[MEMBER_STATUS.WITHDRAWN]} href={admin.isSuper ? "/admin/withdrawals" : undefined} icon="door-exit" tone="primary" />
          <Stat label="재가입" value={rejoined ?? 0} href="/admin/members?rejoin=yes" icon="user-plus" tone="blue" />
        </div>
      )}

      {todos !== null && (
        <div>
          <div className="fw-bold mb-2">처리할 일</div>
          <div className="row row-cards g-2 g-md-3">
            <Stat label="소개 필요"   value={todos.introNeeded} href="/admin/members?intro=needed" icon="heart-handshake" tone="blue" wide />
            <Stat label="재승인 요청" value={todos.reapplied}   href="/admin/members?reapply=yes"  icon="user-exclamation" tone="red" wide />
          </div>
        </div>
      )}

      {traffic !== null && <TrafficSummary rows={traffic} period={period} />}

      {series !== null && (
        <TrafficChart series={series}>
          <TrafficRangePicker from={range.from} to={range.to} max={presets.today} presets={presets.list} query={{ days: params.days }} />
        </TrafficChart>
      )}

      {counts === null && traffic === null && (
        <div className="alert alert-info mb-0">아직 허용된 메뉴가 없어요. 최고관리자에게 권한을 요청해 주세요.</div>
      )}
    </div>
  );
}

/** 차트 빠른 선택(한국 시간 날짜). today = 오늘 날짜(종료일 상한). */
function Stat({ label, value, href, icon, tone, wide = false }: { label: string; value: number; href?: string; icon: string; tone: "yellow" | "green" | "primary" | "blue" | "red"; wide?: boolean }) {
  const inner = (
    <div className="card-body p-2 p-md-3">
      <div className="d-flex align-items-center gap-3">
        <span className={`avatar avatar-md bg-${tone}-lt d-none d-md-inline-flex flex-shrink-0`}>
          <i className={`ti ti-${icon} fs-2`} aria-hidden="true" />
        </span>
        <div className="w-100 text-center text-md-start">
          <div className="text-secondary">{label}</div>
          <div className="adm-stat text-break">
            {value}
            <span className="fs-5 fw-normal text-secondary ms-1">명</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className={wide ? "col-6" : "col-4"}>
      {href === undefined ? <div className="card h-100">{inner}</div> : <Link href={href} className="card card-link card-link-pop h-100 text-decoration-none">{inner}</Link>}
    </div>
  );
}
