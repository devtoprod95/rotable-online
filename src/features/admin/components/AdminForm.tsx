"use client";

import { adminFetch } from "@/features/admin/lib/admin-fetch";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { AdminBackButton } from "@/shared/components/admin/AdminBackButton";
import { AccessChip, ActionBar, FormField, Section } from "@/shared/components/admin/ui";
import { ADMIN_LIMITS, GRANTABLE_PAGES, SUPER_ROLE } from "@/features/admin/domain/admin-pages";

interface RoleOption {
  id:          number;
  name:        string;
  displayName: string;
  pages:       string[];
}

interface AdminValue {
  id:       number;
  username: string;
  name:     string;
  isActive: boolean;
  roleIds:  number[];
}

/** 관리자 만들기·수정. admin 이 없으면 새로 만든다. 삭제는 수정일 때만. */
export function AdminForm({ roles, admin }: { roles: RoleOption[]; admin?: AdminValue }) {
  const router                              = useRouter();
  const [busy, setBusy]                     = useState(false);
  const [savePayload, setSavePayload]        = useState<Record<string, unknown> | null>(null); // 저장 확인을 기다리는 내용
  const [done, setDone]                    = useState<string | null>(null); // 성공 안내(확인하면 목록으로)
  const [error, setError]                   = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete]   = useState(false);
  const [selected, setSelected]             = useState<number[]>(admin?.roleIds ?? []);

  // 고른 역할이 허용하는 항목의 합집합. 최고관리자 역할이 있으면 전부 허용(판정 규칙은 서버 canAccess 와 같다).
  const chosen  = roles.filter((r) => selected.includes(r.id));
  const isSuper = chosen.some((r) => r.name === SUPER_ROLE);
  const allowed = new Set(chosen.flatMap((r) => r.pages));

  async function call(url: string, method: string, body?: unknown): Promise<void> {
    setBusy(true);

    try {
      const res  = await adminFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body:    body === undefined ? undefined : JSON.stringify(body),
      });
      const json = await res.json();

      if (!res.ok) {
        setConfirmDelete(false);
        setError(json.message ?? "처리하지 못했어요. 다시 시도해 주세요.");

        return;
      }

      setConfirmDelete(false);
      setDone(method === "DELETE" ? "삭제되었습니다." : "저장되었습니다.");
    } catch {
      setConfirmDelete(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    // 만들기·수정은 서버에 저장되는 동작이라 한 번 더 확인한다.
    setSavePayload({
      username: form.get("username"),
      name:     form.get("name"),
      password: form.get("password"),
      isActive: form.get("isActive") === "on",
      roleIds:  form.getAll("roleIds").map(Number),
    });
  }

  return (
    <form onSubmit={onSubmit}>
      <AdminAlert
        open={done !== null}
        tone="success"
        title={done ?? ""}
        onClose={() => {
          setDone(null);
          router.push("/admin/admins");
          router.refresh();
        }}
      />
      <AdminAlert open={error !== null} title="저장할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AdminConfirm
        open={savePayload !== null}
        title={admin ? "수정 내용을 저장할까요?" : "관리자를 추가할까요?"}
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={() => void call(admin ? `/api/admin/admins/${admin.id}` : "/api/admin/admins", admin ? "PUT" : "POST", savePayload).then(() => setSavePayload(null))}
        onClose={() => setSavePayload(null)}
      />
      <AdminConfirm
        open={confirmDelete}
        danger
        title="이 관리자를 삭제할까요?"
        message="삭제하면 되돌릴 수 없어요."
        confirmText={busy ? "삭제 중…" : "삭제"}
        busy={busy}
        onConfirm={() => admin && void call(`/api/admin/admins/${admin.id}`, "DELETE")}
        onClose={() => setConfirmDelete(false)}
      />

      <div className="d-flex flex-column gap-3">
        <Section title="기본 정보" icon="user">
          <div className="row">
            <div className="col-md-6">
              <FormField label="아이디" hint={`영문·숫자·_ ${ADMIN_LIMITS.USERNAME_MIN}~${ADMIN_LIMITS.USERNAME_MAX}자`}>
                <input name="username" defaultValue={admin?.username} required autoComplete="off" className="form-control" />
              </FormField>
            </div>
            <div className="col-md-6">
              <FormField label="이름">
                <input name="name" defaultValue={admin?.name} required maxLength={ADMIN_LIMITS.NAME_MAX} className="form-control" />
              </FormField>
            </div>
          </div>
          <FormField
            label={admin ? "새 비밀번호" : "비밀번호"}
            hint={admin ? "바꿀 때만 입력해요. 바꾸면 로그인 중인 기기는 로그아웃돼요." : "8자 이상, 영문·숫자·특수문자를 모두 포함해요."}
          >
            <input name="password" type="password" autoComplete="new-password" required={!admin} className="form-control" />
          </FormField>
          <label className="form-check form-switch mb-0">
            <input type="checkbox" className="form-check-input" name="isActive" defaultChecked={admin?.isActive ?? true} />
            <span className="form-check-label">활성 (끄면 로그인할 수 없어요)</span>
          </label>
        </Section>

        <Section title="권한(역할)" icon="shield-lock">
          <FormField label="권한 선택" hint="여러 개를 고르면 허용 항목이 합쳐져요.">
            <div className="d-flex flex-wrap gap-2">
              {roles.map((role) => (
                <label key={role.id} className="adm-access-item py-2">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    name="roleIds"
                    value={role.id}
                    checked={selected.includes(role.id)}
                    onChange={(e) => setSelected(e.target.checked ? [...selected, role.id] : selected.filter((id) => id !== role.id))}
                  />
                  <span className="fw-bold text-reset">{role.displayName}</span>
                </label>
              ))}
            </div>
          </FormField>
        </Section>

        <Section
          title="접근할 수 있는 항목"
          icon="lock-open"
          footer={
            <ActionBar>
              <AdminBackButton fallbackHref="/admin/admins" />
              {admin ? (
                <button type="button" className="btn btn-outline-danger" onClick={() => setConfirmDelete(true)}>
                  삭제
                </button>
              ) : null}
              <button type="submit" disabled={busy} className="btn btn-primary">
                {busy ? "저장 중…" : "저장"}
              </button>
            </ActionBar>
          }
        >
          <div className="d-flex flex-wrap gap-2">
            {GRANTABLE_PAGES.map((page) => (
              <AccessChip key={page.key} label={page.label} on={isSuper || allowed.has(page.key)} />
            ))}
            <AccessChip label="관리자 · 권한 설정" on={isSuper} />
          </div>
          <div className="text-secondary small mt-2">고른 권한에 따라 바로 바뀌어요. 저장해야 적용돼요.</div>
        </Section>
      </div>
    </form>
  );
}
