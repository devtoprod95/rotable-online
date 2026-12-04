"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";

interface Item {
  key:   string;
  label: string;
  value: string;
}

/**
 * 선호 선택: 내가 정한 선호 조건(후보) 중에서 중요한 조건을 고른다.
 * 기본 개수(required)는 반드시 골라야 하고, 이용권과 함께 산 추가 개수만큼(max 까지) 더 고를 수 있다. max 만큼 고르면 나머지는 눌러도 선택되지 않는다. 확인 모달을 거쳐 저장한다.
 */
export function PrefPickForm({ items, picks, required, max }: { items: Item[]; picks: string[]; required: number; max: number }) {
  const router                  = useRouter();
  const [selected, setSelected] = useState<string[]>(picks);
  const [confirm, setConfirm]   = useState(false);
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [done, setDone]         = useState(false);

  const full = selected.length >= max;

  function toggle(key: string) {
    if (selected.includes(key)) {
      setSelected(selected.filter((k) => k !== key));
    } else if (!full) {
      setSelected([...selected, key]);
    }
  }

  async function save() {
    setBusy(true);

    try {
      const res  = await fetch("/api/member/pref-picks", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ keys: selected }),
      });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      if (!res.ok) {
        setError(json?.message ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      setDone(true);
    } catch {
      setConfirm(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <AlertModal open={error !== null} title="저장하지 못했어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="💗"
        title="선호 조건을 골랐어요"
        message="운영진이 고른 조건을 보고 어울리는 분을 소개해 드릴게요."
        onClose={() => {
          setDone(false);
          router.replace("/home");
          router.refresh();
        }}
      />
      <ConfirmModal
        open={confirm}
        icon="💗"
        title="이 조건으로 정할까요?"
        message={items.filter((i) => selected.includes(i.key)).map((i) => i.label).join(", ")}
        confirmText={busy ? "저장 중…" : "정하기"}
        busy={busy}
        onConfirm={save}
        onClose={() => setConfirm(false)}
      />

      <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-700">
        {required === max ? `${required}개 중 ` : `기본 ${required}개 · 최대 ${max}개 중 `}{selected.length}개 선택했어요
      </p>

      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const checked = selected.includes(item.key);

          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => toggle(item.key)}
                disabled={!checked && full}
                aria-pressed={checked}
                className={
                  "flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition disabled:opacity-40 " +
                  (checked ? "border-brand-500 bg-brand-50" : "border-zinc-200 bg-white")
                }
              >
                <span
                  className={
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-bold " +
                    (checked ? "bg-brand-500 text-white" : "border-2 border-zinc-300 text-transparent")
                  }
                >
                  ✓
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold text-zinc-900">{item.label}</span>
                  <span className="break-words text-sm text-zinc-500">{item.value}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <button type="button" disabled={selected.length < required || busy} onClick={() => setConfirm(true)} className={primaryButtonClass}>
        이 조건으로 정하기
      </button>
    </div>
  );
}
