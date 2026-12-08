import "server-only";
import { PREF_KEYS, activePrefItems, requiredPickCount, type ActivePrefItem } from "@/features/member/domain/pref-items";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { prefValuesOf, type ParsedPreferences, type PrefValues } from "@/features/member/domain/preference-form";
import { findPickData } from "@/features/member/server/repository";
import { getCurrentPlan } from "@/features/payment/server/repository";

export interface PrefPickState {
  base:     number;           // 이용권에 포함된 기본 개수(운영진이 승인할 때 정한 값). 0 이면 아직 승인 전
  paid:     boolean;          // 결제가 확인된 이용권이 있는가. 없으면 아직 고를 수 없다
  limit:    number;           // 고를 수 있는 개수 = 기본 + 지금 쓰는 이용권의 추가 개수(최대 PREF_PICK_LIMIT.MAX). 결제 전이면 0
  max:      number;           // 고를 수 있는 가장 많은 수(limit 과 후보 수 중 작은 쪽). 0~max 개를 고르면 된다(안 골라도 된다)
  items:    ActivePrefItem[]; // 후보: 회원이 "상관없음"이 아니라 제한을 건 선호 조건
  picks:    string[];         // 지금 고른 항목 키(후보에 없는 것은 뺀다)
  saved:    boolean;          // 회원이 결제 후 중요 조건을 직접 저장했는가(0개 저장도 저장). member_accounts.pref_picks_saved_at
  done:     boolean;          // 소개받을 준비가 됐는가 = 승인 + 결제 확인 + 저장함. 아니면 소개 필요가 아니고 소개할 수 없다
}

/**
 * 회원의 선호 선택 상태. "마쳤는가"의 판정은 여기 한 곳에서만 한다(홈·매칭·선택 화면이 같이 쓴다).
 * 선호 조건은 이용권 결제가 확인된 뒤에 고른다. 고를 수 있는 개수는 저장하지 않고 계산한다:
 * 기본 개수 + 지금 쓰는 이용권의 추가 개수(이용권마다 따로이고, 먼저 받은 이용권의 소개를 다 쓰면 다음 이용권의 개수로 바뀐다), 최대 PREF_PICK_LIMIT.MAX.
 * 올해 값이 필요하므로 요청이 들어온 뒤(getCurrentMember 이후)에 불러야 한다.
 */
/** 저장된 값(또는 저장 전 미리보기 값)으로 선택 상태를 계산한다. 판정은 여기 한 곳. */
function pickStateOf(base: number, planPickCount: number | null, prefs: PrefValues, stored: string[], savedAt: Date | null): PrefPickState {
  const items    = activePrefItems(prefs, new Date().getFullYear());
  const picks    = stored.filter((key) => items.some((item) => item.key === key));
  const paid     = planPickCount !== null;
  const limit    = base === 0 || planPickCount === null ? 0 : Math.min(PREF_PICK_LIMIT.MAX, base + planPickCount);
  const max      = requiredPickCount(limit, items.length);

  // 중요 조건은 0~max 개를 고른다(많이 고를수록 맞는 분이 적어 소개가 늦어진다). 개수와 관계없이 회원이 한 번 저장해야 소개가 시작된다.
  const saved = savedAt !== null;

  return { base, paid, limit, max, items, picks: picks.slice(0, max), saved, done: paid && base > 0 && saved };
}

export async function getPrefPickState(memberId: number): Promise<PrefPickState | null> {
  const data = await findPickData(memberId);
  if (data === null) {
    return null;
  }

  const plan = await getCurrentPlan(memberId);

  return pickStateOf(data.limit, plan?.pickCount ?? null, data.profile, data.picks, data.savedAt);
}

/** 저장하기 전에, 새 선호 조건(prefs)으로 바뀔 선택 상태. 선호 조건 화면이 한 번에 저장할 때 중요 조건을 이 상태로 확인한다. */
export async function previewPrefPickState(memberId: number, prefs: ParsedPreferences): Promise<PrefPickState | null> {
  const data = await findPickData(memberId);
  if (data === null) {
    return null;
  }

  const plan = await getCurrentPlan(memberId);

  return pickStateOf(data.limit, plan?.pickCount ?? null, prefValuesOf(prefs), data.picks, data.savedAt);
}

/** 고른 중요 조건 확인. 통과하면 중복을 뺀 키, 아니면 안내 문구. */
export function checkPickKeys(state: PrefPickState, keys: unknown): { ok: true; keys: string[] } | { ok: false; message: string } {
  if (!Array.isArray(keys) || !keys.every((k) => typeof k === "string" && PREF_KEYS.includes(k))) {
    return { ok: false, message: "선택한 항목을 다시 확인해 주세요." };
  }

  const unique = [...new Set(keys as string[])];
  if (!unique.every((key) => state.items.some((item) => item.key === key))) {
    return { ok: false, message: "고를 수 없는 항목이 있어요. 선호 조건을 다시 확인해 주세요." };
  }

  if (unique.length > state.max) {
    return { ok: false, message: `중요 조건은 최대 ${state.max}개까지 고를 수 있어요.` };
  }

  return { ok: true, keys: unique };
}
