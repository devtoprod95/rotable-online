import Link from "next/link";
import { CopyLink } from "@/features/marketing/components/CopyLink";
import {
  DISPLAY_SOURCES,
  LINKED_SOURCES,
  TRAFFIC_PERIODS,
  TRAFFIC_SOURCE_ICON,
  TRAFFIC_SOURCE,
  TRAFFIC_SOURCE_LABEL,
  UNTRACKED,
  UNTRACKED_LABEL,
  VISIT_KEEP_DAYS,
  periodQuery,
  rateText,
  trackedUrl,
  type TrafficPeriod,
  type TrafficSource,
} from "@/features/marketing/domain/traffic-source";
import { NO_TRAFFIC, type TrafficCounts } from "@/features/marketing/server/traffic";

/** 유입 경로 화면 조각. 경로별 카드(/admin/traffic)와 대시보드의 요약 카드가 같은 집계(TrafficCounts)를 읽는다. */

const count = (n: number): string => n.toLocaleString("ko-KR");

/** 단계 한 줄: 이름 · 인원 · 앞 단계 대비 비율, 아래에 막대. */
function Stage({ label, value, prev }: { label: string; value: number; prev: number }) {
  const percent = prev === 0 ? 0 : Math.min(100, Math.round((value / prev) * 100));

  return (
    <div>
      <div className="d-flex justify-content-between align-items-baseline gap-2">
        <span className="text-secondary">{label}</span>
        <span>
          <b>{count(value)}</b>
          <span className="text-secondary ms-1">명 · {rateText(value, prev)}</span>
        </span>
      </div>
      <div className="progress progress-sm mt-1" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-bar" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/**
 * 경로 카드 한 장: 이름 · 방문자 수 · 가입 → 승인 → 매칭권 결제 단계 · 안내 링크 복사.
 * 모바일(375px)은 한 줄에 한 장, 넓은 화면은 두 장씩.
 */
export function SourceCard({ source, counts, siteUrl }: { source: TrafficSource; counts: TrafficCounts; siteUrl: string }) {
  return (
    <div className="col-12 col-md-6">
      <div className="card h-100">
        <div className="card-body d-flex flex-column gap-3">
          <div className="d-flex align-items-center gap-3">
            <span className="avatar bg-primary-lt flex-shrink-0">
              <i className={`ti ti-${TRAFFIC_SOURCE_ICON[source]} fs-2`} aria-hidden="true" />
            </span>
            <div>
              <div className="fw-bold fs-3">{TRAFFIC_SOURCE_LABEL[source]}</div>
              <div className="text-secondary small">가입률 {rateText(counts.signups, counts.visitors)}</div>
            </div>
            <div className="ms-auto text-end">
              <div className="adm-stat">{count(counts.visitors)}</div>
              <div className="text-secondary small">방문자</div>
            </div>
          </div>

          <div className="d-flex flex-column gap-2">
            <Stage label="가입"        value={counts.signups}  prev={counts.visitors} />
            <Stage label="승인"        value={counts.approved} prev={counts.signups} />
            <Stage label="매칭권 결제" value={counts.paid}     prev={counts.approved} />
          </div>

          <div className="mt-auto">
            {LINKED_SOURCES.includes(source) ? (
              <>
                <div className="text-secondary small mb-1">안내 링크</div>
                <CopyLink url={trackedUrl(siteUrl, source)} />
              </>
            ) : (
              <div className="text-secondary small">링크 끝에 <code>?src=</code> 없이 주소로 바로 들어온 접속이에요. 이미 나간 예전 링크도 여기에 쌓여요.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 대시보드용 요약: 기간 선택 + 안내 링크 경로마다 방문자 · 가입 · 결제를 한 줄에.
 * 맨 위(기간 버튼 바로 아래) 합계 줄은 선택한 기간의 모든 경로 총합이다. 모바일(375px): 기간 버튼이 전체 폭 3등분(40px 이상), 경로는 한 줄(숫자 3칸), "자세히 보기"는 아래 전체 폭 버튼.
 */
export function TrafficSummary({ rows, period }: { rows: Map<string, TrafficCounts>; period: TrafficPeriod }) {
  // 합계는 카드에 보이지 않는 경로(기타 링크·접속 기록 없음)까지 모두 더한다. 유입 경로 화면의 합계 카드와 같은 값
  const total = [...rows.values()].reduce((sum, r) => ({ visitors: sum.visitors + r.visitors, signups: sum.signups + r.signups, paid: sum.paid + r.paid }), { visitors: 0, signups: 0, paid: 0 });

  // 카드 목록에 늘 보이는 경로 + 기록이 있는 그 밖의 경로(기타 링크·접속 기록 없음). 그래야 줄들의 합이 합계와 맞는다
  const extra: (TrafficSource | typeof UNTRACKED)[] = ([TRAFFIC_SOURCE.OTHER, UNTRACKED] as const).filter((key) => (rows.get(key)?.visits ?? 0) + (rows.get(key)?.signups ?? 0) > 0);
  const to    = `/admin/traffic${periodQuery(period)}`;

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">
          <i className="ti ti-chart-bar me-2 text-primary" aria-hidden="true" />
          유입 경로
        </h3>
      </div>
      <div className="card-body pb-2">
        <div className="btn-group w-100" role="group" aria-label="기간">
          {TRAFFIC_PERIODS.map((p) => (
            <Link key={p.value} href={`/admin${periodQuery(p)}`} scroll={false} className={"btn" + (p.value === period.value ? " btn-primary" : "")} aria-current={p.value === period.value ? "true" : undefined} style={{ minHeight: "2.5rem" }}>
              {p.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="list-group list-group-flush">
        <div className="list-group-item d-flex align-items-center gap-2 gap-md-3 py-3 bg-primary-lt">
          <span className="avatar avatar-sm bg-primary text-white flex-shrink-0 d-none d-sm-inline-flex">
            <i className="ti ti-sum fs-3" aria-hidden="true" />
          </span>
          <span className="fw-bold flex-grow-1">{period.label} 합계</span>
          <Figure label="방문자" value={total.visitors} />
          <Figure label="가입" value={total.signups} />
          <Figure label="결제" value={total.paid} />
        </div>
        {DISPLAY_SOURCES.map((source) => {
          const counts = rows.get(source) ?? NO_TRAFFIC;

          return (
            <Link key={source} href={to} className="list-group-item list-group-item-action d-flex align-items-center gap-2 gap-md-3 py-3 text-decoration-none">
              <span className="avatar avatar-sm bg-primary-lt flex-shrink-0 d-none d-sm-inline-flex">
                <i className={`ti ti-${TRAFFIC_SOURCE_ICON[source]} fs-3`} aria-hidden="true" />
              </span>
              <span className="fw-bold text-reset flex-grow-1 text-break">{TRAFFIC_SOURCE_LABEL[source]}</span>
              <Figure label="방문자" value={counts.visitors} />
              <Figure label="가입" value={counts.signups} />
              <Figure label="결제" value={counts.paid} />
            </Link>
          );
        })}
        {extra.map((key) => {
          const counts    = rows.get(key) ?? NO_TRAFFIC;
          const untracked = key === UNTRACKED;

          return (
            <Link key={key} href={to} className="list-group-item list-group-item-action d-flex align-items-center gap-2 gap-md-3 py-3 text-decoration-none">
              <span className="avatar avatar-sm bg-secondary-lt flex-shrink-0 d-none d-sm-inline-flex">
                <i className={`ti ti-${untracked ? "history" : "link"} fs-3`} aria-hidden="true" />
              </span>
              <span className="text-secondary flex-grow-1 text-break">{key === UNTRACKED ? UNTRACKED_LABEL : TRAFFIC_SOURCE_LABEL[key]}</span>
              <Figure label="방문자" value={untracked ? null : counts.visitors} />
              <Figure label="가입" value={counts.signups} />
              <Figure label="결제" value={counts.paid} />
            </Link>
          );
        })}
      </div>
      {period.days === null || period.days > VISIT_KEEP_DAYS ? (
        <div className="card-body py-2 text-secondary small">{VISIT_KEEP_DAYS}일이 지난 방문자는 날짜별로 합쳐 세요. 다른 날 다시 온 같은 분은 중복돼요.</div>
      ) : null}
      <div className="card-footer d-grid d-md-flex justify-content-md-end">
        <Link href={to} className="btn btn-outline-primary" style={{ minHeight: "2.5rem" }}>
          자세히 보기
          <i className="ti ti-chevron-right ms-1" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="text-center flex-shrink-0" style={{ minWidth: "3.25rem" }}>
      <span className="d-block fw-bold fs-3 text-reset lh-1">{value === null ? "-" : count(value)}</span>
      <span className="text-secondary small">{label}</span>
    </span>
  );
}
