import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, Section, TableSkeleton } from "@/shared/components/admin/ui";
import { ResponsiveRecords } from "@/features/system/components/ServerDashboardParts";
import { AdminMessageForm, type Recipient } from "@/features/push/components/AdminMessageForm";
import { ADMIN_MESSAGE_KEEP_DAYS, ADMIN_MESSAGE_PAGE_SIZE, ADMIN_MESSAGE_PATH } from "@/features/push/domain/push-inbox";
import { listAdminMessages, listPushRecipientsByIds } from "@/features/push/server/push-repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { formatDateTime } from "@/shared/lib/format-date";
import { GenderBadge } from "@/features/member/components/GenderBadge";
import { AdminPhoneCopy } from "@/features/member/components/AdminPhoneCopy";
import { MemberQuickView } from "@/features/member/components/MemberQuickView";
import { MemberPhotoPreview } from "@/features/member/components/MemberPhotoPreview";

export const metadata: Metadata = { title: "푸시 보내기" };

const READ_FILTERS = [
  { value: "all",    label: "전체" },
  { value: "unread", label: "안 읽음" },
  { value: "read",   label: "읽음" },
] as const;

type ReadFilter = (typeof READ_FILTERS)[number]["value"];

/**
 * 푸시 보내기(최고관리자). 위: 알림 쓰기(받는 회원·제목·내용·이동 화면). 아래: 보낸 내역과 읽음 여부(회원이 읽은 시각).
 * 읽음의 원본은 member_push_notifications.read_at 이다. 운영진이 보낸 알림은 30일 뒤 자동으로 지워진다(ADMIN_MESSAGE_KEEP_DAYS). 회원 상세의 [알림 보내기]가 ?to=회원번호 로 받는 사람을 채워 연다.
 * 모바일(375px): 쓰기 칸은 전체 폭 위아래, 내역은 카드 목록(회원 · 제목 · 읽음 배지 · 시각).
 */
export default function AdminPushMessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="푸시 보내기" breadcrumb={[{ label: "운영" }, { label: "푸시 보내기" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("super");

  const params = await searchParams;
  const read   = (READ_FILTERS.find((f) => f.value === params.read)?.value ?? "all") as ReadFilter;
  const page   = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const toId   = /^\d{1,15}$/.test(params.to ?? "") ? Number(params.to) : null;

  const [list, first] = await Promise.all([listAdminMessages({ read, page, size: ADMIN_MESSAGE_PAGE_SIZE }), toId === null ? Promise.resolve([]) : listPushRecipientsByIds([toId])]);
  const initial: Recipient[] = first;
  const href = (r: ReadFilter, p = 1): string => `${ADMIN_MESSAGE_PATH}?${new URLSearchParams({ ...(r === "all" ? {} : { read: r }), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div className="d-flex flex-column gap-3">
      <Section title="알림 쓰기" icon="send">
        <AdminMessageForm initial={initial} />
      </Section>

      <Section title={`보낸 내역 (안 읽음 ${list.unread}건)`} icon="mail-opened" fill>
        <div className="card-body pb-2">
          <div className="btn-group w-100 w-md-auto" role="group" aria-label="읽음 여부">
            {READ_FILTERS.map((f) => (
              <Link key={f.value} href={href(f.value)} scroll={false} className={"btn" + (f.value === read ? " btn-primary" : "")} aria-current={f.value === read ? "true" : undefined} style={{ minHeight: "2.5rem" }}>
                {f.label}
              </Link>
            ))}
          </div>
        </div>
        {list.items.length === 0 ? (
          <EmptyState title="보낸 알림이 없어요" message="위에서 알림을 써서 보내면 여기에 쌓이고, 회원이 읽었는지 볼 수 있어요." />
        ) : (
          <ResponsiveRecords
            columns={["받은 회원", "제목", "읽음", "보낸 시각", "보낸 관리자"]}
            titleIndex={1}
            rows={list.items.map((m) => ({
              key:   m.id,
              cells: [
                <div key="m" className="d-flex align-items-center gap-2">
                  <MemberPhotoPreview name={m.memberName} photos={m.photos} />
                  <div style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center flex-wrap gap-1">
                      <GenderBadge gender={m.gender} />
                      {m.gender === null ? <span className="fw-bold">{m.memberName}</span> : <MemberQuickView memberId={m.memberId} name={m.memberName} />}
                    </div>
                    <div className="small"><AdminPhoneCopy phone={m.phone} /></div>
                  </div>
                </div>,
                <div key="t" style={{ minWidth: 0 }}>
                  <div className="fw-bold text-break">{m.title}</div>
                  {m.body === "" ? null : <div className="text-secondary small text-break" style={{ whiteSpace: "pre-wrap" }}>{m.body}</div>}
                </div>,
                m.readAt === null ? <span key="r" className="badge bg-yellow-lt">안 읽음</span> : <span key="r" className="badge bg-green-lt" title="읽은 시각">읽음 · {formatDateTime(m.readAt)}</span>,
                formatDateTime(m.sentAt),
                m.senderName,
              ],
            }))}
          />
        )}
        <Pagination page={list.page} total={list.total} size={ADMIN_MESSAGE_PAGE_SIZE} hrefFor={(p) => href(read, p)} />
      </Section>

      <div className="text-secondary small">
        보낸 알림은 {ADMIN_MESSAGE_KEEP_DAYS}일 뒤 자동으로 지워져요. 회원이 알림을 켜지 않았어도 회원의 알림 목록(운영진 알림 탭)에 남고, 회원이 그 탭을 열거나 알림을 누르면 "읽음"으로 바뀌어요. 관리자 대행 로그인으로 본 것은 읽음으로 바뀌지 않아요.
      </div>
    </div>
  );
}
