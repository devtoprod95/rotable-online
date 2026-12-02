"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { AdminBackButton } from "@/components/admin/AdminBackButton";
import { ActionBar, FormField, Section } from "@/components/admin/ui";
import { ADMIN_LIMITS, GRANTABLE_PAGES } from "@/domain/admin-pages";

interface RoleValue {
  id:          number;
  name:        string;
  displayName: string;
  isSystem:    boolean;
  pages:       string[];
}

/** 역할 만들기·수정 + 이 역할이 접근할 수 있는 항목 설정. role 이 없으면 새로 만든다. */
export function RoleForm({ role }: { role?: RoleValue }) {
  const router                            = useRouter();
  const [busy, setBusy]                   = useState(false);
  const [error, setError]                 = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function call(url: string, method: string, body?: unknown): Promise<void> {
    setBusy(true);

    try {
      const res  = await fetch(url, {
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

      router.push("/admin/roles");
      router.refresh();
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

    void call(role ? `/api/admin/roles/${role.id}` : "/api/admin/roles", role ? "PUT" : "POST", {
      name:        form.get("name"),
      displayName: form.get("displayName"),
      pages:       form.getAll("pages"),
    });
  }

  const locked = role?.isSystem === true;

  return (
    <form onSubmit={onSubmit}>
      <AdminAlert open={error !== null} title="저장할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AdminConfirm
        open={confirmDelete}
        danger
        title="이 권한을 삭제할까요?"
        message="삭제하면 되돌릴 수 없어요."
        confirmText={busy ? "삭제 중…" : "삭제"}
        busy={busy}
        onConfirm={() => role && void call(`/api/admin/roles/${role.id}`, "DELETE")}
        onClose={() => setConfirmDelete(false)}
      />

      <div className="d-flex flex-column gap-3">
        <Section title="기본 정보" icon="id">
          <div className="row">
            <div className="col-md-6">
              <FormField label="역할 코드" hint={role ? "만든 뒤에는 바꿀 수 없어요." : "영문으로 시작하는 영문·숫자·_ (예: support)"}>
                <input name="name" defaultValue={role?.name} required readOnly={role !== undefined} className="form-control" />
              </FormField>
            </div>
            <div className="col-md-6">
              <FormField label="권한명">
                <input name="displayName" defaultValue={role?.displayName} required readOnly={locked} maxLength={ADMIN_LIMITS.ROLE_NAME_MAX} className="form-control" />
              </FormField>
            </div>
          </div>
        </Section>

        <Section
          title="접근할 수 있는 항목"
          icon="lock-open"
          footer={
            <ActionBar>
              {role && !locked ? (
                <button type="button" className="btn btn-outline-danger" onClick={() => setConfirmDelete(true)}>
                  삭제
                </button>
              ) : null}
              <AdminBackButton fallbackHref="/admin/roles" />
              {locked ? null : (
                <button type="submit" disabled={busy} className="btn btn-primary">
                  {busy ? "저장 중…" : "저장"}
                </button>
              )}
            </ActionBar>
          }
        >
          <p className="text-secondary mb-3">
            {locked ? "최고관리자는 모든 항목을 쓸 수 있어요. 바꿀 수 없는 기본 권한이에요." : "관리자·권한 관리 화면은 최고관리자만 쓸 수 있어서 여기서 정하지 않아요."}
          </p>
          <div className="d-flex flex-column gap-2">
            {GRANTABLE_PAGES.map((page) => (
              <label key={page.key} className="adm-access-item">
                <input
                  type="checkbox"
                  className="form-check-input mt-1"
                  name="pages"
                  value={page.key}
                  defaultChecked={locked || role?.pages.includes(page.key)}
                  disabled={locked}
                />
                <span>
                  <span className="d-block fw-bold text-reset">{page.label}</span>
                  <span className="d-block text-secondary small">{page.description}</span>
                </span>
              </label>
            ))}
          </div>
        </Section>
      </div>
    </form>
  );
}
