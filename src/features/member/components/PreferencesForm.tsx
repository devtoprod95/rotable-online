"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PreferenceFields, usePreferenceState } from "@/features/member/components/PreferenceFields";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import type { ReapplyInitial } from "@/features/member/domain/member-profile-form";
import { prefSliderRanges } from "@/features/member/domain/member-options";
import { parsePreferences, prefValuesOf } from "@/features/member/domain/preference-form";
import { activePrefItems, requiredPickCount, type ActivePrefItem } from "@/features/member/domain/pref-items";

/** 중요 조건 고르기 정보. 승인 완료 회원만 있다(null 이면 이 칸을 숨긴다). */
export interface PickInfo {
  paid:  boolean;  // 이용권 결제가 확인됐는가. 아니면 고를 수 없다는 안내만 보인다
  limit: number;   // 고를 수 있는 개수(기본 + 이용권 추가). 실제로 고를 수는 후보 수와 비교해 정한다(requiredPickCount)
  picks: string[]; // 지금 저장된 선택
}

/**
 * 선호 조건 한 화면: 선호 조건 정하기 + 중요 조건 고르기를 한 번에 저장한다.
 * 중요 조건 후보는 저장하지 않은 입력에서 바로 계산한다(서버와 같은 규칙: parsePreferences → activePrefItems).
 * 그래서 아래에서 키 조건을 새로 정하면 그 자리에서 후보에 나타나고, "상관없음"으로 바꾸면 후보와 선택에서 바로 빠진다.
 */
export function PreferencesForm({ initial, pick }: { initial: ReapplyInitial; pick: PickInfo | null }) {
  const router                      = useRouter();
  const formRef                     = useRef<HTMLFormElement>(null);
  const ranges                      = prefSliderRanges(initial.gender); // 상대 성별의 가입 조건에 맞춘 나이·키 범위
  const state                       = usePreferenceState(initial, ranges);
  const [errors, setErrors]         = useState<Record<string, string>>({});
  const [formData, setFormData]     = useState<FormData | null>(null); // 확인을 기다리는 제출 내용
  const [busy, setBusy]             = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [done, setDone]             = useState(false);
  const [items, setItems]           = useState<ActivePrefItem[]>([]);
  const [selected, setSelected]     = useState<string[]>(pick?.picks ?? []);
  const [formTick, setFormTick]     = useState(0); // 라디오·선택 상자처럼 상태 밖의 입력이 바뀌면 올려서 후보를 다시 계산한다

  // 입력이 바뀔 때마다 후보를 다시 계산한다. 숨은 입력이 화면에 반영된 다음 읽도록 한 프레임 뒤에 계산한다.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (formRef.current !== null) {
        setItems(activePrefItems(prefValuesOf(parsePreferences(new FormData(formRef.current), {}, new Date().getFullYear())), new Date().getFullYear()));
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [state.prefRegions, state.prefReligions, state.ageRange, state.heightRange, state.educationRange, state.incomeRange, state.assetRange, formTick]);

  const canPick  = pick !== null && pick.paid;
  const need     = canPick ? requiredPickCount(pick.limit, items.length) : 0;
  const chosen   = selected.filter((key) => items.some((item) => item.key === key)); // "상관없음"으로 바뀐 조건은 선택에서 빠진다
  const full     = chosen.length >= need;
  const pickMiss = canPick && need > 0 && chosen.length < need;

  function toggle(key: string) {
    if (chosen.includes(key)) {
      setSelected(chosen.filter((k) => k !== key));
    } else if (!full) {
      setSelected([...chosen, key]);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    if (pickMiss) {
      setErrors({ picks: `중요 조건을 ${need}개 골라 주세요.` });
      document.getElementById("picks")?.scrollIntoView({ behavior: "smooth", block: "start" });

      return;
    }

    const data = new FormData(event.currentTarget);
    data.delete("picks");
    chosen.forEach((key) => data.append("picks", key));
    setFormData(data);
  }

  async function save(form: FormData) {
    setBusy(true);

    try {
      const res  = await fetch("/api/member/preferences", { method: "PUT", body: form });
      const json = await res.json().catch(() => null);

      setFormData(null);
      if (!res.ok) {
        setErrors(json?.data?.errors ?? {});
        setError(json?.message ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      setDone(true);
    } catch {
      setFormData(null);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} onChange={() => setFormTick((n) => n + 1)} noValidate className="flex flex-col gap-6">
      <AlertModal open={error !== null} title="저장할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="💗"
        title="선호 조건을 저장했어요"
        message={canPick && need > 0 ? "운영진이 고른 중요 조건을 보고 어울리는 분을 소개해 드릴게요." : undefined}
        onClose={() => {
          setDone(false);
          router.replace("/me");
          router.refresh();
        }}
      />
      <ConfirmModal
        open={formData !== null}
        icon="💗"
        title="선호 조건을 저장할까요?"
        message={canPick && chosen.length > 0 ? `중요 조건: ${items.filter((i) => chosen.includes(i.key)).map((i) => i.label).join(", ")}` : undefined}
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={() => formData && void save(formData)}
        onClose={() => setFormData(null)}
      />

      <section className="card-soft flex flex-col gap-5 rounded-3xl bg-white p-5">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-900">1. 선호 조건 정하기</h2>
          <p className="mt-1 text-sm leading-relaxed text-zinc-500">만나고 싶은 분의 조건을 정해 주세요. 정한 조건은 바로 아래 중요 조건 후보에 나타나요.</p>
        </div>
        <PreferenceFields state={state} errors={errors} initial={initial} ranges={ranges} />
      </section>

      {pick !== null ? (
        <section id="picks" className="card-soft flex scroll-mt-24 flex-col gap-4 rounded-3xl bg-white p-5">
          <div>
            <h2 className="text-lg font-extrabold text-zinc-900">2. 중요 조건 고르기</h2>
            <p className="mt-1 text-sm leading-relaxed text-zinc-500">정한 조건 중에서 꼭 지켜야 할 조건을 골라요. 운영진은 이 조건에 맞는 분을 먼저 소개해요.</p>
          </div>

          {!pick.paid ? (
            <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-600">
              이용권을 결제하고 운영진이 확인하면 중요 조건을 고를 수 있어요. 선호 조건은 지금 저장해 둘 수 있어요.
            </p>
          ) : need === 0 ? (
            <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-600">
              정한 조건이 모두 &lsquo;상관없음&rsquo;이에요. 위에서 조건을 하나 이상 정하면 여기서 고를 수 있어요.
            </p>
          ) : (
            <>
              <p className={"rounded-2xl px-4 py-3 text-sm font-semibold " + (errors.picks ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-700")}>
                {need}개 중 {chosen.length}개 골랐어요{items.length < pick.limit ? ` · 정한 조건이 ${items.length}개라서 모두 고르면 돼요` : ""}
              </p>
              <ul className="flex flex-col gap-2">
                {items.map((item) => {
                  const checked = chosen.includes(item.key);

                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => toggle(item.key)}
                        disabled={!checked && full}
                        aria-pressed={checked}
                        className={"flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition disabled:opacity-40 " + (checked ? "border-brand-500 bg-brand-50" : "border-zinc-200 bg-white")}
                      >
                        <span className={"flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-bold " + (checked ? "bg-brand-500 text-white" : "border-2 border-zinc-300 text-transparent")}>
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
            </>
          )}
        </section>
      ) : null}

      <button type="submit" disabled={busy} className={primaryButtonClass}>
        {pickMiss ? `중요 조건을 ${need - chosen.length}개 더 골라 주세요` : "저장하기"}
      </button>
    </form>
  );
}
