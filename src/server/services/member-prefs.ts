import "server-only";
import { PREF_KEYS, activePrefItems, requiredPickCount, type ActivePrefItem } from "@/domain/pref-items";
import { findPickData, replacePrefPicks } from "@/server/repositories/member";

export interface PrefPickState {
  limit:    number;           // 운영진이 승인할 때 정한 최대 수
  required: number;           // 실제로 골라야 하는 수(최대 수와 후보 수 중 작은 쪽)
  items:    ActivePrefItem[]; // 후보: 회원이 "상관없음"이 아니라 제한을 건 선호 조건
  picks:    string[];         // 지금 고른 항목 키(후보에 없는 것은 뺀다)
  done:     boolean;          // 선호 선택을 마쳤는가
}

/**
 * 회원의 선호 선택 상태. "마쳤는가"의 판정은 여기 한 곳에서만 한다(홈·매칭·선택 화면이 같이 쓴다).
 * 올해 값이 필요하므로 요청이 들어온 뒤(getCurrentMember 이후)에 불러야 한다.
 */
export async function getPrefPickState(memberId: number): Promise<PrefPickState | null> {
  const data = await findPickData(memberId);
  if (data === null) {
    return null;
  }

  const items    = activePrefItems(data.profile, new Date().getFullYear());
  const picks    = data.picks.filter((key) => items.some((item) => item.key === key));
  const required = requiredPickCount(data.limit, items.length);

  return { limit: data.limit, required, items, picks, done: data.limit > 0 && picks.length >= required };
}

export type SavePicksResult = { ok: true } | { ok: false; message: string; status: number };

/** 선호 선택 저장. 후보 안의 항목을 정확히 required 개 골라야 한다. */
export async function savePrefPicks(memberId: number, keys: unknown): Promise<SavePicksResult> {
  const state = await getPrefPickState(memberId);
  if (state === null || state.limit === 0) {
    return { ok: false, message: "아직 선호 조건을 고를 수 없어요.", status: 409 };
  }

  if (!Array.isArray(keys) || !keys.every((k) => typeof k === "string" && PREF_KEYS.includes(k))) {
    return { ok: false, message: "선택한 항목을 다시 확인해 주세요.", status: 400 };
  }

  const unique = [...new Set(keys as string[])];
  if (!unique.every((key) => state.items.some((item) => item.key === key))) {
    return { ok: false, message: "고를 수 없는 항목이 있어요. 선호 조건을 다시 확인해 주세요.", status: 400 };
  }

  if (unique.length !== state.required) {
    return { ok: false, message: `중요하게 보는 조건을 ${state.required}개 골라 주세요.`, status: 400 };
  }

  await replacePrefPicks(memberId, unique);

  return { ok: true };
}
