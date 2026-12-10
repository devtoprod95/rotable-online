"use client";

import { useEffect, useState, type RefObject } from "react";
import type { usePreferenceState } from "@/features/member/components/PreferenceFields";
import { parsePreferences, prefValuesOf } from "@/features/member/domain/preference-form";
import { activePrefItems, requiredPickCount, type ActivePrefItem } from "@/features/member/domain/pref-items";
import type { PickInfo } from "@/features/member/components/PreferencesForm";

/**
 * 선호 조건 화면(PreferencesForm)의 "선호 조건 고르기" 상태.
 * 후보는 저장하지 않은 입력에서 바로 계산한다(서버와 같은 규칙: parsePreferences → activePrefItems).
 * 그래서 키 조건을 새로 정하면 그 자리에서 후보에 나타나고, "상관없음"으로 바꾸면 후보와 선택에서 바로 빠진다.
 * 선호 조건은 선택 사항이다: 0~need(최대) 개를 고르면 된다. 서버 판정(member-prefs.ts 의 max)과 같다.
 * 라디오·선택 상자처럼 state 밖의 입력이 바뀌면 화면이 bump() 를 불러 다시 계산하게 한다.
 */
export function useImportantPicks(formRef: RefObject<HTMLFormElement | null>, state: ReturnType<typeof usePreferenceState>, pick: PickInfo | null) {
  const [items, setItems]       = useState<ActivePrefItem[]>([]);
  const [selected, setSelected] = useState<string[]>(pick?.picks ?? []);
  const [formTick, setFormTick] = useState(0);

  // 입력이 바뀔 때마다 후보를 다시 계산한다. 숨은 입력이 화면에 반영된 다음 읽도록 한 프레임 뒤에 계산한다.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (formRef.current !== null) {
        setItems(activePrefItems(prefValuesOf(parsePreferences(new FormData(formRef.current), {}, new Date().getFullYear())), new Date().getFullYear()));
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [formRef, state.prefRegions, state.prefReligions, state.ageRange, state.heightRange, state.educationRange, state.incomeRange, state.assetRange, formTick]);

  const canPick  = pick !== null && pick.paid;
  const need     = canPick ? requiredPickCount(pick.limit, items.length) : 0;
  const chosen   = selected.filter((key) => items.some((item) => item.key === key)); // "상관없음"으로 바뀐 조건은 선택에서 빠진다
  const full     = chosen.length >= need;

  function toggle(key: string) {
    if (chosen.includes(key)) {
      setSelected(chosen.filter((k) => k !== key));
    } else if (!full) {
      setSelected([...chosen, key]);
    }
  }

  return { items, canPick, need, chosen, full, toggle, bump: () => setFormTick((n) => n + 1) };
}
