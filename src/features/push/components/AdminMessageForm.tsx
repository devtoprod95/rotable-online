"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { PUSH_TEST_TARGETS } from "@/features/push/domain/push";
import { ADMIN_MESSAGE_API, ADMIN_MESSAGE_BODY_MAX, ADMIN_MESSAGE_MAX_TO, ADMIN_MESSAGE_TITLE_MAX } from "@/features/push/domain/push-inbox";

export interface Recipient {
  id:     number;
  name:   string;
  phone4: string;
  devices: number; // 알림을 켠 기기 수
}

const label = (r: Recipient): string => `${r.name} (${r.phone4})`;

/** 알림 받는 환경 표시: 켠 기기가 있으면 초록, 없으면 노랑(푸시는 안 가고 알림 목록에만 남는다). */
function DeviceBadge({ devices }: { devices: number }) {
  return devices > 0 ? <span className="badge bg-green-lt">푸시 켜짐 {devices}대</span> : <span className="badge bg-yellow-lt" title="푸시는 가지 않고 회원의 알림 목록에만 남아요">푸시 꺼짐</span>;
}

/**
 * 운영진 알림 보내기(최고관리자). 받는 회원을 이름·휴대폰·#회원번호로 찾아 고르고, 제목·내용·누르면 열 화면을 정해 보낸다.
 * fixed 이면 받는 회원을 바꿀 수 없다(모달에서 회원 상세·목록 선택으로 연 경우). onSent 는 보내기에 성공하고 안내 창을 닫았을 때 부른다.
 * 모바일(375px): 모든 칸이 전체 폭으로 위아래, 검색 결과는 한 줄에 한 명(40px 이상), [보내기]는 전체 폭 버튼.
 */
export function AdminMessageForm({ initial, fixed = false, onSent }: { initial: Recipient[]; fixed?: boolean; onSent?: () => void }) {
  const router                    = useRouter();
  const [to, setTo]               = useState<Recipient[]>(initial);
  const [q, setQ]                 = useState("");
  const [found, setFound]         = useState<Recipient[]>([]);
  const [title, setTitle]         = useState("");
  const [body, setBody]           = useState("");
  const [path, setPath]           = useState<string>(PUSH_TEST_TARGETS[0].path);
  const [confirm, setConfirm]     = useState(false);
  const [busy, setBusy]           = useState(false);
  const [notice, setNotice]       = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term === "") {
      setFound([]);

      return;
    }

    // 입력이 멈춘 뒤 한 번만 찾는다(타자마다 요청하지 않는다).
    const timer = setTimeout(async () => {
      const res = await adminRequest<Recipient[]>(`${ADMIN_MESSAGE_API}/members?q=${encodeURIComponent(term)}`);
      setFound(res.ok ? (res.data ?? []).filter((r) => !to.some((t) => t.id === r.id)) : []);
    }, 300);

    return () => clearTimeout(timer);
  }, [q, to]);

  const ready = to.length > 0 && title.trim() !== "";
  const off   = to.filter((r) => r.devices === 0);
  const where = PUSH_TEST_TARGETS.find((t) => t.path === path)?.label ?? "";

  async function send() {
    setBusy(true);

    try {
      const res = await adminRequest(ADMIN_MESSAGE_API, { method: "POST", json: { memberIds: to.map((r) => r.id), title, body, path } });

      setConfirm(false);
      setNotice({ ok: res.ok, message: res.message });
      if (res.ok) {
        setTo([]);
        setTitle("");
        setBody("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "알림을 보냈어요" : "보내지 못했어요"} message={notice?.message} onClose={() => {
        const ok = notice?.ok;

        setNotice(null);
        if (ok) {
          onSent?.();
        }
      }} />
      <AdminConfirm
        open={confirm}
        title={`${to.length}명에게 알림을 보낼까요?`}
        message={
          <div className="text-start">
            <p className="mb-2">회원 휴대폰에 실제로 알림이 떠요. 보낸 뒤에는 취소할 수 없어요.</p>
            <div className="border rounded p-2 mb-2">
              <div className="fw-bold text-break">{title}</div>
              {body.trim() === "" ? null : <div className="text-secondary small text-break" style={{ whiteSpace: "pre-wrap" }}>{body}</div>}
            </div>
            <div className="text-secondary small">받는 사람: {to.map(label).join(", ")}</div>
            {off.length > 0 ? (
              <div className="alert alert-warning py-2 mt-2 mb-0 small">
                푸시가 꺼진 회원 {off.length}명({off.map((r) => r.name).join(", ")})은 폰에 알림이 뜨지 않고, 앱의 알림 목록에서만 볼 수 있어요.
              </div>
            ) : null}
            <div className="text-secondary small">누르면 [{where}] 화면으로 이동해요.</div>
          </div>
        }
        confirmText={busy ? "보내는 중…" : "보내기"}
        busy={busy}
        onConfirm={send}
        onClose={() => setConfirm(false)}
      />

      <div className="mb-3">
        <label className="form-label" htmlFor="push-to-q">받는 회원 <span className="text-secondary small">({to.length}/{ADMIN_MESSAGE_MAX_TO})</span></label>
        {to.length > 0 ? (
          <div className="d-flex flex-wrap gap-2 mb-2">
            {to.map((r) => (
              <span key={r.id} className="badge bg-blue-lt d-inline-flex align-items-center gap-1 fs-5 py-2">
                {label(r)}
                <DeviceBadge devices={r.devices} />
                {fixed ? null : <button type="button" className="btn-close ms-1" style={{ fontSize: "0.6rem" }} aria-label={`${r.name} 빼기`} onClick={() => setTo(to.filter((t) => t.id !== r.id))} />}
              </span>
            ))}
          </div>
        ) : null}
        {fixed ? null : <input id="push-to-q" type="search" className="form-control" style={{ minHeight: "2.5rem" }} placeholder="이름, 휴대폰 번호 일부, #회원번호로 찾기" value={q} disabled={to.length >= ADMIN_MESSAGE_MAX_TO} onChange={(e) => setQ(e.target.value)} />}
        {found.length > 0 ? (
          <div className="list-group mt-2">
            {found.map((r) => (
              <button
                key={r.id}
                type="button"
                className="list-group-item list-group-item-action"
                style={{ minHeight: "2.5rem" }}
                onClick={() => {
                  setTo([...to, r]);
                  setQ("");
                  setFound([]);
                }}
              >
                <i className="ti ti-plus me-1" aria-hidden="true" />
                {label(r)} <span className="text-secondary small mx-1">#{r.id}</span>
                <DeviceBadge devices={r.devices} />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor="push-title">제목 <span className="text-secondary small">({title.length}/{ADMIN_MESSAGE_TITLE_MAX})</span></label>
        <input id="push-title" type="text" className="form-control" style={{ minHeight: "2.5rem" }} maxLength={ADMIN_MESSAGE_TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor="push-body">내용 <span className="text-secondary small">({body.length}/{ADMIN_MESSAGE_BODY_MAX}, 비워도 돼요)</span></label>
        <textarea id="push-body" className="form-control" rows={4} maxLength={ADMIN_MESSAGE_BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>

      <div className="mb-3">
        <label className="form-label" htmlFor="push-path">알림을 누르면 이동할 화면</label>
        <select id="push-path" className="form-select" style={{ minHeight: "2.5rem" }} value={path} onChange={(e) => setPath(e.target.value)}>
          {PUSH_TEST_TARGETS.map((t) => (
            <option key={t.path} value={t.path}>{t.label}</option>
          ))}
        </select>
      </div>

      <div className="d-grid d-md-flex justify-content-md-end">
        <button type="button" className="btn btn-primary" style={{ minHeight: "2.5rem" }} disabled={!ready || busy} onClick={() => setConfirm(true)}>
          <i className="ti ti-send me-1" aria-hidden="true" />
          알림 보내기
        </button>
      </div>
    </>
  );
}
