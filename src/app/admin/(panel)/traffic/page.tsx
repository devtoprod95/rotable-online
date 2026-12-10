import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ResponsiveRecords } from "@/features/system/components/ServerDashboardParts";
import { SourceCard } from "@/features/marketing/components/TrafficParts";
import { TrafficChart } from "@/features/marketing/components/TrafficChart";
import { AdminPage, Section, TableSkeleton } from "@/shared/components/admin/ui";
import {
  DISPLAY_SOURCES,
  TRAFFIC_PERIODS,
  TRAFFIC_SOURCE,
  TRAFFIC_SOURCE_LABEL,
  UNTRACKED,
  UNTRACKED_LABEL,
  VISIT_KEEP_DAYS,
  parseTrafficPeriod,
  periodSince,
  periodQuery,
  rateText,
  type TrafficSource,
} from "@/features/marketing/domain/traffic-source";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { getGuideSiteUrl } from "@/features/site/domain/site";
import { NO_TRAFFIC, getTrafficBySource, getTrafficSeries } from "@/features/marketing/server/traffic";

export const metadata: Metadata = { title: "유입 경로" };

/** 카드 밖의 경로(표로 보여 준다). untracked = 접속 기록 없이 가입한 회원. */
const OTHER_ROWS: (TrafficSource | typeof UNTRACKED)[] = [TRAFFIC_SOURCE.OTHER, UNTRACKED];

const count = (n: number): string => n.toLocaleString("ko-KR");

/**
 * 유입 경로. 위: 기간 선택(오늘이 기본)과 전체 합계. 그 아래: 날짜별 추이 차트. 가운데: 문토·프립·네이버·오프라인·직접 접속마다 카드 한 장(방문자 → 가입 → 승인 → 매칭권 결제 단계, 링크 복사). 아래: 그 밖의 접속. 최고관리자만.
 * 접속은 기간 안의 접속, 가입·승인·결제는 기간 안에 가입한 회원 기준이다. 수치는 저장하지 않고 조회할 때 센다.
 * 모바일(375px): 합계는 2×2, 경로 카드는 한 줄에 한 장, 링크는 주소 위·복사 버튼 아래 전체 폭, 그 밖의 접속은 카드 목록.
 */
export default function AdminTrafficPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="유입 경로" breadcrumb={[{ label: "기타" }, { label: "유입 경로" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <TrafficBody searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function TrafficBody({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("super");
  await connection(); // 기간 기준 시각(Date.now)과 안내 주소(환경 변수)를 요청 때 읽는다

  const params  = await searchParams;
  const period  = parseTrafficPeriod(params.days);
  const since   = periodSince(period);
  const [rows, series] = await Promise.all([getTrafficBySource(since), getTrafficSeries(since, null)]);
  const siteUrl = getGuideSiteUrl();
  const total   = [...rows.values()].reduce((sum, r) => ({
    visits:   sum.visits + r.visits,
    visitors: sum.visitors + r.visitors,
    signups:  sum.signups + r.signups,
    approved: sum.approved + r.approved,
    paid:     sum.paid + r.paid,
  }), NO_TRAFFIC);
  const others  = OTHER_ROWS.filter((key) => (rows.get(key)?.visits ?? 0) + (rows.get(key)?.signups ?? 0) > 0);

  return (
    <div className="d-flex flex-column gap-3">
      <div className="btn-group w-100 w-md-auto align-self-md-start" role="group" aria-label="기간">
        {TRAFFIC_PERIODS.map((p) => (
          <Link key={p.value} href={`/admin/traffic${periodQuery(p)}`} scroll={false} className={"btn" + (p.value === period.value ? " btn-primary" : "")} aria-current={p.value === period.value ? "true" : undefined} style={{ minHeight: "2.5rem" }}>
            {p.label}
          </Link>
        ))}
      </div>

      <div className="row row-cards g-2 g-md-3">
        <Total label="방문자"       value={total.visitors} icon="eye"            tone="blue" />
        <Total label="가입"         value={total.signups}  icon="user-plus"      tone="yellow" />
        <Total label="승인"         value={total.approved} icon="user-check"     tone="green" />
        <Total label="매칭권 결제"  value={total.paid}     icon="credit-card"    tone="primary" />
      </div>

      <TrafficChart series={series} />

      <div className="row row-cards g-2 g-md-3">
        {DISPLAY_SOURCES.map((source) => (
          <SourceCard key={source} source={source} counts={rows.get(source) ?? NO_TRAFFIC} siteUrl={siteUrl} />
        ))}
      </div>

      {others.length > 0 ? (
        <Section title="그 밖의 접속" icon="list-details">
          <ResponsiveRecords
            columns={["경로", "방문자", "가입", "승인", "매칭권 결제", "가입률"]}
            numericColumns={[1, 2, 3, 4, 5]}
            rows={others.map((key) => {
              const r         = rows.get(key) ?? NO_TRAFFIC;
              const untracked = key === UNTRACKED;

              return {
                key,
                cells: [
                  untracked ? UNTRACKED_LABEL : TRAFFIC_SOURCE_LABEL[key],
                  untracked ? "-" : count(r.visitors),
                  count(r.signups),
                  count(r.approved),
                  count(r.paid),
                  untracked ? "-" : rateText(r.signups, r.visitors),
                ],
              };
            })}
          />
        </Section>
      ) : null}

      <div className="text-secondary small">
        방문자는 같은 브라우저를 한 명으로 센 수예요. {VISIT_KEEP_DAYS}일이 지난 접속은 스냅샷(날짜별 합계)만 남겨서, 그보다 긴 기간의 방문자는 날짜별로 합친 수예요(다른 날 다시 온 같은 분은 중복). 가입·승인·결제는 기간 안에 가입한 회원 기준이고, 막대와 비율은 바로 앞 단계 대비예요(결제 = 매칭권 결제 완료).
        
      </div>
    </div>
  );
}

function Total({ label, value, icon, tone }: { label: string; value: number; icon: string; tone: string }) {
  return (
    <div className="col-6 col-lg-3">
      <div className="card h-100">
        <div className="card-body p-2 p-md-3 d-flex align-items-center gap-3">
          <span className={`avatar avatar-md bg-${tone}-lt d-none d-sm-inline-flex flex-shrink-0`}>
            <i className={`ti ti-${icon} fs-2`} aria-hidden="true" />
          </span>
          <div className="w-100 text-center text-sm-start">
            <div className="text-secondary">{label}</div>
            <div className="adm-stat">
              {count(value)}
              <span className="fs-5 fw-normal text-secondary ms-1">명</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
