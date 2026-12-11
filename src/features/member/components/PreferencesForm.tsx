"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { PreferenceFields, usePreferenceState } from "@/features/member/components/PreferenceFields";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import type { ReapplyInitial } from "@/features/member/domain/member-profile-form";
import Link from "next/link";
import { PREF_PICK_LIMIT, prefSliderRanges } from "@/features/member/domain/member-options";
import { request } from "@/shared/lib/request";
import { useImportantPicks } from "@/features/member/components/use-important-picks";

/** 선호 조건 고르기 정보. 승인 완료 회원만 있다(null 이면 이 칸을 숨긴다). */
export interface PickInfo {
  paid:  boolean;  // 소개권 결제가 확인됐는가. 아니면 고를 수 없다는 안내만 보인다
  limit: number;   // 고를 수 있는 개수(결제 확인 후 = held). 실제로 고를 수는 후보 수와 비교해 정한다(requiredPickCount)
  held:  number;   // 가진 선호 조건 개수(기본 1 + 추가 지급 합계, 최대 PREF_PICK_LIMIT.MAX). 결제 전에도 안내에 쓴다
  picks: string[]; // 지금 저장된 선택
}

/**
 * 선호 조건 한 화면: 선호 조건 정하기 + 선호 조건 고르기를 한 번에 저장한다.
 * 선호 조건 후보 계산과 선택 상태는 useImportantPicks 가 맡는다.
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

  // 선호 조건 고르기(후보는 저장하지 않은 입력에서 바로 계산한다)
  const { items, canPick, need, chosen, full, toggle, bump } = useImportantPicks(formRef, state, pick);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    const data = new FormData(event.currentTarget);
    data.delete("picks");
    chosen.forEach((key) => data.append("picks", key));
    setFormData(data);
  }

  async function save(form: FormData) {
    setBusy(true);

    try {
      const res = await request<{ errors?: Record<string, string> }>("/api/member/preferences", { method: "PUT", body: form, fallback: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });

      setFormData(null);
      if (!res.ok) {
        setErrors(res.data?.errors ?? {});
        setError(res.message);

        return;
      }

      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} onChange={bump} noValidate className="flex flex-col gap-6">
      <AlertModal open={error !== null} title="저장할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="💗"
        title="선호 조건을 저장했어요"
        message={canPick && chosen.length > 0 ? "운영진이 고른 선호 조건을 보고 어울리는 분을 소개해 드릴게요." : undefined}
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
        message={canPick && chosen.length > 0 ? `선호 조건: ${items.filter((i) => chosen.includes(i.key)).map((i) => i.label).join(", ")}` : undefined}
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={() => formData && void save(formData)}
        onClose={() => setFormData(null)}
      />

      <section className="card-soft flex flex-col gap-5 rounded-3xl bg-white p-5">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-900">1. 선호 조건 정하기</h2>
          <p className="mt-1 text-sm leading-relaxed text-zinc-500">만나고 싶은 분의 조건을 정해 주세요. 정한 조건은 바로 아래 선호 조건 후보에 나타나요.</p>
        </div>
        <PreferenceFields state={state} errors={errors} initial={initial} ranges={ranges} />
      </section>

      {pick !== null ? (
        <section id="picks" className="card-soft flex scroll-mt-24 flex-col gap-4 rounded-3xl bg-white p-5">
          <div>
            <h2 className="text-lg font-extrabold text-zinc-900">2. 선호 조건 고르기</h2>
            <p className="mt-1 text-sm leading-relaxed text-zinc-500">정한 조건 중에서 꼭 지켜야 할 조건을 골라 저장해요. 운영진은 이 조건에 맞는 분만 소개해요. <b className="text-zinc-700">저장해야 소개가 시작되고</b>, 꼭 지킬 조건이 없으면 고르지 않고 저장해도 돼요.</p>
          </div>

          {!pick.paid ? (
            <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-600">
              소개권을 결제하고 운영진이 확인하면 선호 조건을 고를 수 있어요. 선호 조건은 지금 저장해 둘 수 있어요.
            </p>
          ) : need === 0 ? (
            <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-600">
              정한 조건이 모두 &lsquo;상관없음&rsquo;이에요. 위에서 조건을 하나 이상 정하면 여기서 고를 수 있어요.
            </p>
          ) : (
            <>
              {/* 가진 개수(held)와 지금 고를 수 있는 개수(need)가 다르면 이유를 따로 알린다: 위에서 정한 조건(후보)이 가진 개수보다 적을 때. */}
              <div className={"rounded-2xl px-4 py-3 text-sm " + (errors.picks ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-700")}>
                <p className="font-semibold">가진 선호 조건 {pick.held}개 · {chosen.length}개 골랐어요 <span className="font-normal">(0개로 저장해도 돼요)</span></p>
                {need < pick.held ? (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">위에서 정한 조건이 {items.length}개라 지금은 {need}개까지 고를 수 있어요. 조건을 더 정하면 더 고를 수 있어요.</p>
                ) : null}
                {pick.held < PREF_PICK_LIMIT.MAX ? (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                    더 고르고 싶으면 {PREF_PICK_LIMIT.MAX - pick.held}개까지 더 추가할 수 있어요(최대 {PREF_PICK_LIMIT.MAX}개).{" "}
                    <Link href="/tickets#pref-pick" className="font-semibold text-brand-700 underline underline-offset-2">추가하러 가기</Link>
                  </p>
                ) : (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">최대 {PREF_PICK_LIMIT.MAX}개를 모두 가지고 있어요.</p>
                )}
              </div>
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
                ⏳ 선호 조건을 많이 고를수록 모두 맞는 분이 적어져서 소개가 어렵고 늦어질 수 있어요. 꼭 지키고 싶은 조건만 골라 주세요.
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
        저장하기
      </button>
    </form>
  );
}
