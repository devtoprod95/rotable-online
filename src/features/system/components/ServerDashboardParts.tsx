import type { ReactNode } from "react";
import { QueueTestButton } from "@/features/system/components/QueueTestButton";
import { EmptyState } from "@/shared/components/admin/ui";
import { JOB_RUN_STATUS_LABEL, type JobRunStatus } from "@/features/system/domain/system";
import { formatDateTime } from "@/shared/lib/format-date";
import type { JobRunRow, LogRow } from "@/features/system/server/repository";

/** 서버 대시보드(/admin/server)의 화면 조각: 기록 표(PC 표·모바일 카드), 큐 수, 사용률 막대, 실행 배지, 로그 목록. */

const RUN_TONE: Record<JobRunStatus, string> = { running: "blue", success: "green", failed: "red" };

/** 사용률(%)에 따른 막대 색. */
const tone = (percent: number): string => (percent >= 90 ? "danger" : percent >= 70 ? "warning" : "success");

export function ResponsiveRecords({ columns, rows, titleIndex = 0, numericColumns = [] }: {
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

export function QueueFooter() {
  return (
    <div className="d-grid d-md-flex justify-content-md-end">
      <QueueTestButton />
    </div>
  );
}

export function QueueCount({ label, value, danger = false }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="col-6 col-md-4 col-lg-2">
      <div className="text-secondary">{label}</div>
      <div className={"adm-stat" + (danger && value > 0 ? " text-danger" : "")}>{value}</div>
    </div>
  );
}

export function Meter({ label, value, percent, sub }: { label: string; value: string; percent: number; sub: string }) {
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

export function Info({ term, value }: { term: string; value: string }) {
  return (
    <>
      <dt className="col-4 text-secondary fw-normal">{term}</dt>
      <dd className="col-8 text-break">{value}</dd>
    </>
  );
}

export function RunBadge({ run }: { run: JobRunRow }) {
  const status = run.status as JobRunStatus;

  return <span className={`badge bg-${RUN_TONE[status] ?? "secondary"}-lt`}>{JOB_RUN_STATUS_LABEL[status] ?? run.status}</span>;
}

export function LogList({ rows, empty, showDuration = false }: { rows: LogRow[] | null; empty: string; showDuration?: boolean }) {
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
