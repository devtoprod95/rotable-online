import type { Metadata } from "next";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { JobRunButton } from "@/components/admin/JobRunButton";
import { LogClearButton } from "@/components/admin/LogClearButton";
import { QueueTestButton } from "@/components/admin/QueueTestButton";
import { AdminPage, EmptyState, Section, TableSkeleton } from "@/components/admin/ui";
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
} from "@/domain/system";
import { ADMIN_MENU, menuLeaves } from "@/domain/admin-pages";
import { formatDateTime } from "@/lib/format-date";
import { listOnlineAdmins } from "@/server/presence";
import {
  countLogsSince,
  lastRunOf,
  listLogs,
  listRuns,
  migrationSummary,
  tableStats,
  type JobRunRow,
  type LogRow,
} from "@/server/repositories/system";
import { getQueueStatus, queueMode } from "@/server/queue";
import { nextRunOf } from "@/server/scheduler";
import { requireAdminPage } from "@/server/services/admin-session";
import { checkConnections, getServerStatus } from "@/server/system-monitor";

export const metadata: Metadata = { title: "서버 대시보드" };

const RUN_TONE: Record<JobRunStatus, string> = { running: "blue", success: "green", failed: "red" };

export default function ServerDashboardPage() {
  return (
    <AdminPage title="서버 대시보드" breadcrumb={[{ label: "시스템" }, { label: "서버 대시보드" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <ServerDashboard />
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

async function ServerDashboard() {
  await requireAdminPage("super");

  const since24h = msAgo(86_400_000);
  const [status, checks, queue, tables, migrations, runs, slow, errors, errorCount, slowCount, lastRuns, onlineAdmins] = await Promise.all([
    getServerStatus(),
    checkConnections(),
    getQueueStatus(),
    safe(tableStats()),
    safe(migrationSummary()),
    safe(listRuns(15)),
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

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
        <span className="text-secondary">{formatDateTime(status.checkedAt)} 기준</span>
        <AutoRefresh seconds={SERVER_REFRESH_SECS} />
      </div>

      {!recordReady && (
        <div className="alert alert-warning mb-0">
          기록 테이블(system_job_runs, system_logs)이 아직 없어요. <code>npm run db:migrate</code> 로 024 마이그레이션을 실행하면 스케줄 실행 기록·느린 쿼리·오류 기록이 보여요.
        </div>
      )}

      <div className="row row-cards">
        <Meter label="CPU" value={`${status.cpuPercent}%`} percent={status.cpuPercent} sub={`${status.cpuCores}코어 · 부하 ${status.loadAvg.join(" / ")}`} />
        <Meter label="메모리" value={`${memPercent}%`} percent={memPercent} sub={`${bytes(status.memUsed)} / ${bytes(status.memTotal)} · 앱 ${bytes(status.processRss)}`} />
        {status.disk ? (
          <Meter label="디스크" value={`${status.disk.percent}%`} percent={status.disk.percent} sub={`${bytes(status.disk.used)} / ${bytes(status.disk.size)} (${status.disk.mount})`} />
        ) : (
          <Meter label="디스크" value="-" percent={0} sub="읽을 수 없어요" />
        )}
        <div className="col-sm-6 col-lg-3">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-secondary">가동 시간</div>
              <div className="adm-stat">{uptime(status.uptimeSec)}</div>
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
            <div className="table-responsive">
              <table className="table table-vcenter mb-0">
                <tbody>
                  {checks.map((c) => (
                    <tr key={c.label}>
                      <td className="fw-bold text-nowrap">{c.label}</td>
                      <td>
                        <span className={`badge bg-${c.ok ? "green" : "red"}-lt me-2`}>{c.ok ? "정상" : "확인 필요"}</span>
                        <span className="text-secondary">{c.detail}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      </div>

      <Section title="접속 중인 관리자" icon="user-check">
        {onlineAdmins === null ? (
          <div className="text-secondary">Redis 에 연결하지 못해 접속 중인 관리자를 읽지 못했어요.</div>
        ) : onlineAdmins.length === 0 ? (
          <div className="text-secondary">최근 {ADMIN_ONLINE_WINDOW_MIN}분 안에 활동한 관리자가 없어요.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-vcenter mb-0">
              <thead>
                <tr>
                  <th>관리자</th>
                  <th>지금 보는 화면</th>
                  <th>마지막 활동</th>
                </tr>
              </thead>
              <tbody>
                {onlineAdmins.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <span className="status-dot status-dot-animated bg-green me-2" />
                      <span className="fw-bold">{a.name}</span> <span className="text-secondary">({a.username})</span>
                    </td>
                    <td>{pageLabel(a.page)}</td>
                    <td className="text-nowrap">{ago(a.seenAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="예약 작업 (스케줄)" icon="clock-play">
        <div className="table-responsive">
          <table className="table table-vcenter mb-0">
            <thead>
              <tr>
                <th>작업</th>
                <th>주기</th>
                <th>다음 실행</th>
                <th>마지막 실행</th>
                <th className="text-end" />
              </tr>
            </thead>
            <tbody>
              {SYSTEM_JOBS.map((job, i) => {
                const last = lastRuns[i];
                const next = nextRunOf(job.cron);

                return (
                  <tr key={job.key}>
                    <td>
                      <div className="fw-bold">{job.label}</div>
                      <div className="text-secondary small">{job.description}</div>
                    </td>
                    <td className="text-nowrap">{job.when}</td>
                    <td className="text-nowrap">{next ? formatDateTime(next) : "-"}</td>
                    <td>
                      {last ? (
                        <>
                          <RunBadge run={last} />
                          <div className="text-secondary small">{formatDateTime(last.startedAt)}</div>
                        </>
                      ) : (
                        <span className="text-secondary">기록 없음</span>
                      )}
                    </td>
                    <td className="text-end">
                      <JobRunButton jobKey={job.key} label={job.label} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="최근 실행 기록" icon="history">
        {runs === null || runs.length === 0 ? (
          <EmptyState title="아직 실행 기록이 없어요" message="예약 시각이 되거나 [지금 실행]을 누르면 쌓여요." />
        ) : (
          <div className="table-responsive">
            <table className="table table-vcenter mb-0">
              <thead>
                <tr>
                  <th>시작</th>
                  <th>작업</th>
                  <th>방식</th>
                  <th>결과</th>
                  <th>걸린 시간</th>
                  <th>내용</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td className="text-nowrap">{formatDateTime(run.startedAt)}</td>
                    <td className="text-nowrap">{SYSTEM_JOBS.find((j) => j.key === run.jobKey)?.label ?? run.jobKey}</td>
                    <td className="text-nowrap">{JOB_TRIGGER_LABEL[run.trigger] ?? run.trigger}</td>
                    <td><RunBadge run={run} /></td>
                    <td className="text-nowrap">{run.finishedAt ? `${run.durationMs}ms` : "-"}</td>
                    <td className="text-secondary">{run.message || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                  <div key={j.id} className="list-group-item px-0 d-flex justify-content-between gap-2">
                    <span className="text-break">
                      <span className="fw-bold">{QUEUE_JOBS[j.name as QueueJobName]?.label ?? j.name}</span> · {j.reason}
                    </span>
                    <span className="text-secondary small text-nowrap">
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
            <div className="text-secondary mb-3">
              적용된 마이그레이션 {migrations?.count ?? "-"}개{migrations?.latest ? ` · 마지막 ${migrations.latest}` : ""}
              {migrations?.latestAt ? ` (${formatDateTime(migrations.latestAt)})` : ""}
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter mb-0">
                <thead>
                  <tr>
                    <th>테이블</th>
                    <th className="text-end">행 수(추정)</th>
                    <th className="text-end">크기</th>
                  </tr>
                </thead>
                <tbody>
                  {tables.map((t) => (
                    <tr key={t.name}>
                      <td><code>{t.name}</code></td>
                      <td className="text-end">{t.rows.toLocaleString("ko-KR")}</td>
                      <td className="text-end">{bytes(t.bytes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>
    </div>
  );
}

function QueueFooter() {
  return (
    <div className="d-flex justify-content-end">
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
    <div className="col-sm-6 col-lg-3">
      <div className="card h-100">
        <div className="card-body">
          <div className="text-secondary">{label}</div>
          <div className="adm-stat">{value}</div>
          <div className="progress progress-sm my-2">
            <div className={`progress-bar bg-${tone(percent)}`} style={{ width: `${Math.min(100, percent)}%` }} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} />
          </div>
          <div className="text-secondary small">{sub}</div>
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
          <summary className="d-flex justify-content-between gap-2" style={{ cursor: "pointer" }}>
            <span className="text-break">{row.title}</span>
            <span className="text-secondary small text-nowrap">
              {showDuration ? `${row.durationMs}ms · ` : ""}
              {formatDateTime(row.createdAt)}
            </span>
          </summary>
          <pre className="mt-2 mb-0 small text-break" style={{ whiteSpace: "pre-wrap" }}>{row.detail || row.title}</pre>
        </details>
      ))}
    </div>
  );
}
