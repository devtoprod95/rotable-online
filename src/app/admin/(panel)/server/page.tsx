import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AutoRefresh } from "@/shared/components/admin/AutoRefresh";
import { JobRunButton } from "@/features/system/components/JobRunButton";
import { LogClearButton } from "@/features/system/components/LogClearButton";
import { QueueTestButton } from "@/features/system/components/QueueTestButton";
import { AdminPage, EmptyState, Pagination, Section, TableSkeleton } from "@/shared/components/admin/ui";
import {
  ADMIN_ONLINE_WINDOW_MIN,
  JOB_RUN_STATUS_LABEL,
  JOB_TRIGGER_LABEL,
  LOG_KEEP_DAYS,
  QUEUE_JOBS,
  SERVER_REFRESH_SECS,
  SLOW_QUERY_MS,
  SYSTEM_JOBS,
  SYSTEM_LOG_KIND,
  type JobRunStatus,
  type QueueJobName,
} from "@/features/system/domain/system";
import { ADMIN_MENU, menuLeaves } from "@/features/admin/domain/admin-pages";
import { formatDateTime } from "@/shared/lib/format-date";
import { buildQuery, parsePage } from "@/shared/lib/pagination";
import { listOnlineAdmins } from "@/features/admin/server/presence";
import {
  countLogsSince,
  lastRunOf,
  listLogs,
  listRunsPage,
  migrationSummary,
  tableStats,
  type JobRunRow,
  type LogRow,
} from "@/features/system/server/repository";
import { getQueueStatus, queueMode } from "@/features/system/server/queue";
import { nextRunOf } from "@/features/system/server/scheduler";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { checkConnections, getServerStatus } from "@/features/system/server/system-monitor";

export const metadata: Metadata = { title: "서버 대시보드" };

const RUN_TONE: Record<JobRunStatus, string> = { running: "blue", success: "green", failed: "red" };

/** 최근 실행 기록 한 쪽에 보여 주는 수. 쪽 번호는 주소의 ?runPage= 에 담는다. */
const RUN_PAGE_SIZE = 10;

export default function ServerDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="서버 대시보드" breadcrumb={[{ label: "시스템" }, { label: "서버 대시보드" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <ServerDashboard searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const bytes = (n: number): string => {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)}GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)}MB`;

  return `${Math.max(1, Math.round(n / 1024))}KB`;
};

const uptime = (sec: number): string => {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);

  return d > 0 ? `${d}일 ${h}시간` : h > 0 ? `${h}시간 ${m}분` : `${m}분`;
};

const msAgo = (ms: number): Date => new Date(Date.now() - ms);

const MENU_LABELS = menuLeaves(ADMIN_MENU);

/** 경로 → 화면 이름. 메뉴에 없는 화면(상세 등)은 가장 가깝게 맞는 메뉴 이름 아래로 묶고, 없으면 경로를 그대로 보여 준다. */
const pageLabel = (path: string): string => {
  if (path === "" || path === "/admin") return path === "" ? "-" : "대시보드";

  const menu = MENU_LABELS.filter((m) => m.href && path.startsWith(m.href)).sort((a, b) => (b.href?.length ?? 0) - (a.href?.length ?? 0))[0];

  return menu ? `${menu.label}${path === menu.href ? "" : " (상세)"}` : path;
};

const ago = (date: Date): string => {
  const sec = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));

  return sec < 60 ? "방금 전" : `${Math.floor(sec / 60)}분 전`;
};

const tone = (percent: number): string => (percent >= 90 ? "danger" : percent >= 70 ? "warning" : "success");

/** 기록 테이블(마이그레이션 024 전)이 없어도 화면이 죽지 않게, 읽기에 실패하면 null 을 돌려준다. */
async function safe<T>(job: Promise<T>): Promise<T | null> {
  try {
    return await job;
  } catch {
    return null;
  }
}

async function ServerDashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("super");

  const runPage = parsePage((await searchParams).runPage);

  const since24h = msAgo(86_400_000);
  const [status, checks, queue, tables, migrations, runs, slow, errors, errorCount, slowCount, lastRuns, onlineAdmins] = await Promise.all([
    getServerStatus(),
    checkConnections(),
    getQueueStatus(),
    safe(tableStats()),
    safe(migrationSummary()),
    safe(listRunsPage(runPage, RUN_PAGE_SIZE)),
    safe(listLogs(SYSTEM_LOG_KIND.SLOW_QUERY, 15)),
    safe(listLogs(SYSTEM_LOG_KIND.ERROR, 15)),
    safe(countLogsSince(SYSTEM_LOG_KIND.ERROR, since24h)),
    safe(countLogsSince(SYSTEM_LOG_KIND.SLOW_QUERY, since24h)),
    Promise.all(SYSTEM_JOBS.map((job) => safe(lastRunOf(job.key)))),
    listOnlineAdmins(),
  ]);

  const mode        = queueMode();
  const memPercent  = Math.round((status.memUsed / status.memTotal) * 1000) / 10;
  const recordReady = runs !== null && slow !== null && errors !== null;
  const runRows     = runs?.items ?? null;

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2">
        <span className="text-secondary small">{formatDateTime(status.checkedAt)} 기준</span>
        <AutoRefresh seconds={SERVER_REFRESH_SECS} />
      </div>

      {!recordReady && (
        <div className="alert alert-warning mb-0">
          기록 테이블(system_job_runs, system_logs)이 아직 없어요. <code>npm run db:migrate</code> 로 024 마이그레이션을 실행하면 스케줄 실행 기록·느린 쿼리·오류 기록이 보여요.
        </div>
      )}

      <div className="row row-cards g-2 g-md-3">
        <Meter label="CPU" value={`${status.cpuPercent}%`} percent={status.cpuPercent} sub={`${status.cpuCores}코어 · 부하 ${status.loadAvg.join(" / ")}`} />
        <Meter label="메모리" value={`${memPercent}%`} percent={memPercent} sub={`${bytes(status.memUsed)} / ${bytes(status.memTotal)} · 앱 ${bytes(status.processRss)}`} />
        {status.disk ? (
          <Meter label="디스크" value={`${status.disk.percent}%`} percent={status.disk.percent} sub={`${bytes(status.disk.used)} / ${bytes(status.disk.size)} (${status.disk.mount})`} />
        ) : (
          <Meter label="디스크" value="-" percent={0} sub="읽을 수 없어요" />
        )}
        <div className="col-6 col-xl-3">
          <div className="card h-100">
            <div className="card-body p-2 p-md-3">
              <div className="text-secondary">가동 시간</div>
              <div className="adm-stat text-break">{uptime(status.uptimeSec)}</div>
              <div className="text-secondary small mt-1">
                오류 {errorCount ?? "-"}건 · 느린 쿼리 {slowCount ?? "-"}건 (24시간)
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row row-cards">
        <div className="col-lg-6">
          <Section title="서버 정보" icon="server-2" fill>
            <dl className="row mb-0">
              <Info term="환경" value={status.environment} />
              <Info term="Node" value={status.nodeVersion} />
              <Info term="운영체제" value={status.platform} />
              <Info term="시간대" value={status.timezone} />
              <Info term="배포 커밋" value={status.commit || "-"} />
              <Info term="앱 힙 메모리" value={bytes(status.heapUsed)} />
            </dl>
          </Section>
        </div>
        <div className="col-lg-6">
          <Section title="연결 점검" icon="plug-connected" fill>
            <ul className="list-group list-group-flush">
              {checks.map((check) => (
                <li key={check.label} className="list-group-item px-0">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <span className="fw-bold">{check.label}</span>
                    <span className={`badge bg-${check.ok ? "green" : "red"}-lt`}>{check.ok ? "정상" : "확인 필요"}</span>
                  </div>
                  <div className="text-secondary small text-break mt-1">{check.detail}</div>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>

      <Section title="접속 중인 관리자" icon="user-check">
        {onlineAdmins === null ? (
          <div className="text-secondary">Redis 에 연결하지 못해 접속 중인 관리자를 읽지 못했어요.</div>
        ) : onlineAdmins.length === 0 ? (
          <div className="text-secondary">최근 {ADMIN_ONLINE_WINDOW_MIN}분 안에 활동한 관리자가 없어요.</div>
        ) : (
          <ResponsiveRecords
            columns={["관리자", "지금 보는 화면", "마지막 활동"]}
            rows={onlineAdmins.map((admin) => ({
              key:   admin.id,
              cells: [
                <>
                  <span className="status-dot status-dot-animated bg-green me-2" aria-hidden="true" />
                  <span className="fw-bold">{admin.name}</span> <span className="text-secondary">({admin.username})</span>
                </>,
                pageLabel(admin.page),
                ago(admin.seenAt),
              ],
            }))}
          />
        )}
      </Section>

      <Section title="예약 작업 (스케줄)" icon="clock-play">
        <ResponsiveRecords
          columns={["작업", "주기", "다음 실행", "마지막 실행"]}
          rows={SYSTEM_JOBS.map((job, index) => {
            const last = lastRuns[index];
            const next = nextRunOf(job.cron);

            return {
              key:    job.key,
              action: <JobRunButton jobKey={job.key} label={job.label} />,
              cells:  [
                <>
                  <div className="fw-bold">{job.label}</div>
                  <div className="text-secondary small fw-normal">{job.description}</div>
                </>,
                job.when,
                next ? formatDateTime(next) : "-",
                last ? (
                  <>
                    <RunBadge run={last} />
                    <div className="text-secondary small">{formatDateTime(last.startedAt)}</div>
                  </>
                ) : (
                  <span className="text-secondary">기록 없음</span>
                ),
              ],
            };
          })}
        />
      </Section>

      <Section
        title="최근 실행 기록"
        icon="history"
        footer={runs !== null && runs.total > RUN_PAGE_SIZE ? <Pagination bare keepScroll page={runs.page} total={runs.total} size={runs.size} hrefFor={(n) => `/admin/server${buildQuery({ runPage: n > 1 ? n : undefined })}`} /> : undefined}
      >
        {runRows === null || runRows.length === 0 ? (
          <EmptyState title="아직 실행 기록이 없어요" message="예약 시각이 되거나 [지금 실행]을 누르면 쌓여요." />
        ) : (
          <ResponsiveRecords
            columns={["No", "시작", "작업", "방식", "결과", "걸린 시간", "내용"]}
            titleIndex={2}
            rows={runRows.map((run, index) => ({
              key:   run.id,
              cells: [
                <span className="text-secondary">{runs!.total - (runs!.page - 1) * runs!.size - index}</span>, // 번호: 최신이 가장 큰 번호
                formatDateTime(run.startedAt),
                SYSTEM_JOBS.find((job) => job.key === run.jobKey)?.label ?? run.jobKey,
                JOB_TRIGGER_LABEL[run.trigger] ?? run.trigger,
                <RunBadge run={run} />,
                run.finishedAt ? `${run.durationMs}ms` : "-",
                <span className="text-secondary">{run.message || "-"}</span>,
              ],
            }))}
          />
        )}
      </Section>

      <Section title="작업 큐" icon="stack-2" footer={<QueueFooter />}>
        {mode === "sync" ? (
          <div className="text-secondary">
            동기(sync) 모드예요. 큐에 넣는 작업을 그 자리에서 바로 실행하고 쌓아 두지 않아요. 운영에서 <code>QUEUE_CONNECTION=redis</code> 와 <code>REDIS_URL</code> 을 설정하면 Redis 에 쌓고 워커가 비동기로 처리해요.
          </div>
        ) : queue === null ? (
          <div className="alert alert-danger mb-0">Redis 에 연결하지 못했어요. <code>REDIS_URL</code> 을 확인해 주세요.</div>
        ) : (
          <>
            <div className="row row-cards mb-3">
              <QueueCount label="대기" value={queue.counts.waiting} />
              <QueueCount label="실행 중" value={queue.counts.active} />
              <QueueCount label="지연" value={queue.counts.delayed} />
              <QueueCount label="완료" value={queue.counts.completed} />
              <QueueCount label="실패" value={queue.counts.failed} danger />
              <QueueCount label="워커" value={queue.workers} />
            </div>
            {queue.failed.length === 0 ? (
              <div className="text-secondary">실패한 작업이 없어요.</div>
            ) : (
              <div className="list-group list-group-flush">
                {queue.failed.map((j) => (
                  <div key={j.id} className="list-group-item px-0 d-flex flex-column flex-md-row justify-content-between gap-1 gap-md-2">
                    <span className="text-break">
                      <span className="fw-bold">{QUEUE_JOBS[j.name as QueueJobName]?.label ?? j.name}</span> · {j.reason}
                    </span>
                    <span className="text-secondary small">
                      {j.attempts}회 시도{j.at ? ` · ${formatDateTime(j.at)}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Section>

      <div className="row row-cards">
        <div className="col-lg-6">
          <Section title={`느린 쿼리 (${SLOW_QUERY_MS}ms 이상)`} icon="database-exclamation" action={slow && slow.length > 0 ? <LogClearButton kind="slow_query" label="느린 쿼리" /> : undefined}>
            <LogList rows={slow} empty="느린 쿼리가 없어요." showDuration />
          </Section>
        </div>
        <div className="col-lg-6">
          <Section title="서버 오류" icon="bug" action={errors && errors.length > 0 ? <LogClearButton kind="error" label="서버 오류" /> : undefined}>
            <LogList rows={errors} empty="기록된 오류가 없어요." />
          </Section>
        </div>
      </div>
      <div className="text-secondary small">느린 쿼리·오류·실행 기록은 {LOG_KEEP_DAYS}일 동안 보관하고, 이후 ‘모니터링 기록 정리’ 작업이 지워요.</div>

      <Section title="데이터 현황" icon="database">
        {tables === null ? (
          <EmptyState title="데이터베이스를 읽지 못했어요" />
        ) : (
          <>
            <div className="text-secondary text-break mb-3">
              적용된 마이그레이션 {migrations?.count ?? "-"}개{migrations?.latest ? ` · 마지막 ${migrations.latest}` : ""}
              {migrations?.latestAt ? ` (${formatDateTime(migrations.latestAt)})` : ""}
            </div>
            <ResponsiveRecords
              columns={["테이블", "행 수(추정)", "크기"]}
              numericColumns={[1, 2]}
              rows={tables.map((table) => ({
                key:   table.name,
                cells: [<code>{table.name}</code>, table.rows.toLocaleString("ko-KR"), bytes(table.bytes)],
              }))}
            />
          </>
        )}
      </Section>
    </div>
  );
}

function ResponsiveRecords({ columns, rows, titleIndex = 0, numericColumns = [] }: {
  columns:         string[];
  rows:            { key: string | number; cells: ReactNode[]; action?: ReactNode }[];
  titleIndex?:     number;
  numericColumns?: number[];
}) {
  const hasActions = rows.some((row) => row.action);

  return (
    <>
      <div className="table-responsive d-none d-md-block">
        <table className="table table-vcenter mb-0">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={column} scope="col" className={numericColumns.includes(index) ? "text-end" : undefined}>
                  {column}
                </th>
              ))}
              {hasActions ? <th scope="col"><span className="visually-hidden">동작</span></th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                {columns.map((column, index) => (
                  <td key={column} className={numericColumns.includes(index) ? "text-end text-nowrap" : "text-break"}>
                    {row.cells[index]}
                  </td>
                ))}
                {hasActions ? <td className="text-end text-nowrap">{row.action}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-group list-group-flush d-md-none">
        {rows.map((row) => (
          <li key={row.key} className="list-group-item px-0 py-3">
            <div className="fw-bold text-break mb-2">{row.cells[titleIndex]}</div>
            <dl className="d-flex flex-column gap-1 mb-0">
              {columns.map((column, index) => index !== titleIndex ? (
                <div key={column} className="row g-2">
                  <dt className="col-5 text-secondary small fw-normal">{column}</dt>
                  <dd className="col-7 text-break mb-0">{row.cells[index]}</dd>
                </div>
              ) : null)}
            </dl>
            {row.action ? <div className="d-grid mt-3">{row.action}</div> : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function QueueFooter() {
  return (
    <div className="d-grid d-md-flex justify-content-md-end">
      <QueueTestButton />
    </div>
  );
}

function QueueCount({ label, value, danger = false }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="col-6 col-md-4 col-lg-2">
      <div className="text-secondary">{label}</div>
      <div className={"adm-stat" + (danger && value > 0 ? " text-danger" : "")}>{value}</div>
    </div>
  );
}

function Meter({ label, value, percent, sub }: { label: string; value: string; percent: number; sub: string }) {
  return (
    <div className="col-6 col-xl-3">
      <div className="card h-100">
        <div className="card-body p-2 p-md-3">
          <div className="text-secondary">{label}</div>
          <div className="adm-stat text-break">{value}</div>
          <div className="progress progress-sm my-2">
            <div className={`progress-bar bg-${tone(percent)}`} style={{ width: `${Math.min(100, percent)}%` }} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} />
          </div>
          <div className="text-secondary small text-break">{sub}</div>
        </div>
      </div>
    </div>
  );
}

function Info({ term, value }: { term: string; value: string }) {
  return (
    <>
      <dt className="col-4 text-secondary fw-normal">{term}</dt>
      <dd className="col-8 text-break">{value}</dd>
    </>
  );
}

function RunBadge({ run }: { run: JobRunRow }) {
  const status = run.status as JobRunStatus;

  return <span className={`badge bg-${RUN_TONE[status] ?? "secondary"}-lt`}>{JOB_RUN_STATUS_LABEL[status] ?? run.status}</span>;
}

function LogList({ rows, empty, showDuration = false }: { rows: LogRow[] | null; empty: string; showDuration?: boolean }) {
  if (rows === null || rows.length === 0) {
    return <EmptyState title={empty} />;
  }

  return (
    <div className="list-group list-group-flush">
      {rows.map((row) => (
        <details key={row.id} className="list-group-item px-0">
          <summary className="d-flex align-items-start gap-2 py-1" style={{ cursor: "pointer" }}>
            <i className="ti ti-chevron-down text-secondary flex-shrink-0" aria-hidden="true" />
            <span className="d-flex flex-column flex-xl-row justify-content-between gap-1 gap-xl-2 flex-grow-1">
              <span className="text-break">{row.title}</span>
              <span className="text-secondary small flex-shrink-0">
                {showDuration ? `${row.durationMs}ms · ` : ""}
                {formatDateTime(row.createdAt)}
              </span>
            </span>
          </summary>
          <pre className="mt-2 mb-0 small text-break" style={{ whiteSpace: "pre-wrap" }}>{row.detail || row.title}</pre>
        </details>
      ))}
    </div>
  );
}
