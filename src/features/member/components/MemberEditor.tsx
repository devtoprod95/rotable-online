"use client";

import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminBackButton } from "@/shared/components/admin/AdminBackButton";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { ApproveGrantFields, approveGrantPayload, EMPTY_APPROVE_GRANT, type ApproveGrant } from "@/features/payment/components/ApproveGrantFields";
import type { GrantPlan } from "@/features/payment/components/GrantForm";
import { ActionBar, FormField, Section } from "@/shared/components/admin/ui";
import { MEMBER_STATUS, PREF_PICK_LIMIT, type MemberStatus } from "@/features/member/domain/member-options";
import type { MemberProfileForm } from "@/features/member/domain/member-profile-form";
import { ProfileFields, PrefFields } from "@/features/member/components/MemberEditorFields";
const REASON_MAX = 500;

type Dialog = "save" | "approve" | "reject" | "rejectFinal" | null;

/**
 * 회원 상세의 편집 영역. 프로필·선호 조건은 처음부터 바로 고칠 수 있는 입력칸이고, 맨 아래 버튼 줄이 상태에 따라 달라진다.
 * - 심사 대기: [목록으로] [저장 후 승인] [승인 거절]   (승인은 선호 조건 최대 수가 필요하다)
 * - 승인 거절된 회원: [목록으로]                       (저장·승인 버튼 없음, 입력칸은 잠긴다. 회원이 다시 승인을 요청하면 심사 대기로 돌아온다)
 * - 그 밖: [목록으로] [저장]                           (수정 권한이 있을 때)
 * 승인 거절을 누르면 사유를 입력하는 모달이 뜨고, 사유는 회원 홈에 그대로 보인다.
 */
export function MemberDetailForm({
  memberId,
  name,
  initial,
  status,
  rejectReason,
  publicFields,
  suspendReason,
  suspendedAt,
  reapplyMessage,
  reappliedAt,
  prefPickLimit,
  canEdit,
  canApprove,
  plans,
  year,
}: {
  memberId:         number;
  name:             string;
  initial:          MemberProfileForm;
  status:           MemberStatus;
  rejectReason:     string;
  publicFields:     string[];      // 소개 상대에게 공개한 항목(profile-visibility.ts). 관리자는 공개 여부와 관계없이 값을 본다
  suspendReason:    string;        // 정지 사유(정지일 때만 의미)
  suspendedAt:      string | null; // 정지한 시각(표시용 문자열)
  reapplyMessage:   string;
  reappliedAt:      string | null; // 재승인을 요청한 시각(표시용 문자열)
  prefPickLimit:    number;
  canEdit:          boolean;
  canApprove:       boolean;
  plans:            GrantPlan[];   // 승인과 함께 지급할 이용권 목록
  year:             number; // 선호 나이 ↔ 출생연도 변환에 쓰는 올해(서버가 요청 시점에 계산해 넘긴다)
}) {
  const router                  = useRouter();
  const [form, setForm]           = useState<MemberProfileForm>(initial);
  const [limit, setLimit]         = useState(String(PREF_PICK_LIMIT.DEFAULT));
  const [reason, setReason]       = useState("");
  const [grant, setGrant]         = useState<ApproveGrant>(EMPTY_APPROVE_GRANT); // 승인과 함께 지급할 이용권·매칭권
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string; ok: boolean } | null>(null);

  const grantPayload = approveGrantPayload(grant);
  const grantSummary = grantPayload === null ? "없음" : [grantPayload.planId === undefined ? "" : `이용권 ${plans.find((p) => p.id === grantPayload.planId)?.name ?? ""}${grantPayload.pickCount ? ` + 선호 조건 ${grantPayload.pickCount}개` : ""}`, grantPayload.matchQuantity === undefined ? "" : `매칭권 ${grantPayload.matchQuantity}장`].filter(Boolean).join(" · ") + ` (${grantPayload.reason})`;
  const reviewing = canApprove && status === MEMBER_STATUS.PENDING;
  const canSave   = canEdit && status !== MEMBER_STATUS.REJECTED; // 승인 거절된 회원은 고치지 않는다(회원이 다시 요청할 때까지 그대로 둔다)

  const set = <K extends keyof MemberProfileForm>(key: K, value: MemberProfileForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  /** JSON 요청 하나. 실패하면 알림 모달을 띄우고 false. */
  async function call(url: string, method: string, body: unknown, failTitle: string): Promise<boolean> {
    const res = await adminRequest(url, { method, json: body }); // 서버가 JSON 이 아닌 오류를 돌려주거나 연결이 끊겨도 res.message 로 안내한다

    if (!res.ok) {
      setNotice({ title: failTitle, message: res.message, ok: false });

      return false;
    }

    return true;
  }

  const saveProfile = (): Promise<boolean> => call(`/api/admin/members/${memberId}`, "PUT", form, "저장할 수 없어요");

  async function save() {
    setBusy(true);

    if (await saveProfile()) {
      setDialog(null);
      setNotice({ title: "저장했어요", message: "프로필과 선호 조건을 저장했어요.", ok: true });
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  /** 저장 후 승인. 수정 권한이 없으면 저장은 건너뛰고 승인만 한다. */
  async function approve() {
    setBusy(true);

    if ((!canEdit || (await saveProfile())) && (await call(`/api/admin/members/${memberId}/approve`, "POST", { limit: Number(limit), grant: approveGrantPayload(grant) ?? undefined }, "승인할 수 없어요"))) {
      setDialog(null);
      setNotice({ title: "승인되었습니다.", message: `이용권에 선호 조건 기본 ${limit}개가 포함돼요. 이용권이 지급되면 소개가 시작돼요.`, ok: true });
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  async function reject() {
    setBusy(true);

    if (await call(`/api/admin/members/${memberId}/reject`, "POST", { reason }, "거절할 수 없어요")) {
      setDialog(null);
      setReason("");
      setNotice({ title: "승인이 거절되었습니다.", message: "입력한 사유가 회원 화면에 보여요.", ok: true });
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  function askApprove() {
    const value = Number(limit);

    if (!Number.isInteger(value) || value < PREF_PICK_LIMIT.MIN || value > PREF_PICK_LIMIT.MAX) {
      setNotice({ title: "선호 조건 기본 개수를 정해 주세요", message: `${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개 사이로 입력해 주세요.`, ok: false });

      return;
    }

    setDialog("approve");
  }

  return (
    <>
      <AdminAlert
        open={notice !== null}
        tone={notice?.ok ? "success" : "danger"}
        title={notice?.title ?? ""}
        message={notice?.message}
        onClose={() => setNotice(null)}
      />
      <AdminConfirm
        open={dialog === "save"}
        title="프로필과 선호 조건을 저장할까요?"
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={save}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "approve"}
        title={`${name}님을 ${canEdit ? "저장 후 " : ""}승인할까요?`}
        message={`이용권에 선호 조건 기본 ${limit}개가 포함돼요. 함께 지급: ${grantSummary}.`}
        confirmText={busy ? "처리 중…" : "승인"}
        busy={busy}
        onConfirm={approve}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "reject"}
        danger
        title="승인을 거절할까요?"
        message={
          <div className="text-start">
            <div className="mb-2">입력한 사유가 회원 홈 화면에 그대로 보여요. 무엇을 보완하면 되는지 적어 주세요.</div>
            <textarea
              rows={4}
              value={reason}
              maxLength={REASON_MAX}
              autoFocus
              placeholder="거절 사유"
              onChange={(e) => setReason(e.target.value)}
              className="form-control"
            />
            <div className="form-hint mt-1">{reason.length} / {REASON_MAX}자</div>
          </div>
        }
        confirmText="다음"
        busy={reason.trim() === ""}
        onConfirm={() => setDialog("rejectFinal")}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "rejectFinal"}
        danger
        title="정말 거절하시겠습니까?"
        message={
          <div className="text-start">
            <div className="mb-2">거절하면 아래 사유가 {name}님 화면에 그대로 보여요.</div>
            <div className="bg-body-tertiary rounded p-2 text-break" style={{ whiteSpace: "pre-wrap" }}>
              {reason.trim()}
            </div>
          </div>
        }
        confirmText={busy ? "거절 중…" : "거절"}
        busy={busy}
        onConfirm={reject}
        onClose={() => setDialog("reject")}
      />

      <Section title="프로필" icon="id">
        <ProfileFields form={form} set={set} disabled={!canSave} publicFields={publicFields} />
      </Section>

      <Section title="선호 조건" icon="heart">
        <PrefFields form={form} set={set} disabled={!canSave} year={year} />
      </Section>

      <Section title="가입 심사" icon="user-check">
        {reappliedAt !== null && status === MEMBER_STATUS.PENDING ? (
          <div className="alert alert-info">
            <div className="fw-bold mb-1">다시 승인을 요청한 회원이에요 ({reappliedAt})</div>
            <div className="small text-secondary">회원이 남긴 말</div>
            <div className="text-break mb-2" style={{ whiteSpace: "pre-wrap" }}>
              {reapplyMessage}
            </div>
            <div className="small text-secondary">이전 거절 사유</div>
            <div className="text-break" style={{ whiteSpace: "pre-wrap" }}>
              {rejectReason}
            </div>
          </div>
        ) : null}

        {status === MEMBER_STATUS.REJECTED ? (
          <div className="alert alert-warning">
            <div className="fw-bold mb-1">승인을 거절한 회원이에요</div>
            <div className="text-break" style={{ whiteSpace: "pre-wrap" }}>
              {rejectReason}
            </div>
            <div className="small text-secondary mt-2">회원이 보완한 내용을 적어 다시 승인을 요청하면 심사 대기로 돌아와요.</div>
          </div>
        ) : null}

        {reviewing ? (
          <FormField label="선호 조건 기본 개수" hint={`승인할 때 정해요. 이용권에 포함되는 개수예요(기본 ${PREF_PICK_LIMIT.DEFAULT}개). 더 고르려면 회원이 이용권을 살 때 개당 추가 결제해요(최대 ${PREF_PICK_LIMIT.MAX}개).`}>
            <input
              type="number"
              inputMode="numeric"
              min={PREF_PICK_LIMIT.MIN}
              max={PREF_PICK_LIMIT.MAX}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="form-control"
            />
          </FormField>
        ) : null}
        {reviewing ? <ApproveGrantFields plans={plans} value={grant} onChange={setGrant} /> : null}
        {reviewing ? null : (
          <p className="mb-0">
            {status === MEMBER_STATUS.ACTIVE
              ? `승인 완료 · 선호 조건 기본 ${prefPickLimit}개`
              : status === MEMBER_STATUS.PENDING
                ? "심사 대기 중이에요. 승인 권한이 있는 관리자가 처리해요."
                : status === MEMBER_STATUS.REJECTED
                  ? "회원이 다시 요청하면 심사할 수 있어요."
                  : `정지된 회원이에요.${suspendedAt ? ` (${suspendedAt})` : ""}${suspendReason ? ` 사유: ${suspendReason}` : ""}`}
          </p>
        )}
      </Section>

      <ActionBar>
        <AdminBackButton fallbackHref="/admin/members" label="목록으로" />
        {reviewing ? (
          <>
            <button type="button" className="btn btn-primary" onClick={askApprove} disabled={busy}>
              {canEdit ? "저장 후 승인" : "승인"}
            </button>
            <button type="button" className="btn btn-outline-danger" onClick={() => setDialog("reject")} disabled={busy}>
              승인 거절
            </button>
          </>
        ) : canSave ? (
          <button type="button" className="btn btn-primary" onClick={() => setDialog("save")} disabled={busy}>
            저장
          </button>
        ) : null}
      </ActionBar>
    </>
  );
}

