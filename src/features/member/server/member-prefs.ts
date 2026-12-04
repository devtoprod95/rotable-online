import "server-only";
import { PREF_KEYS, activePrefItems, requiredPickCount, type ActivePrefItem } from "@/features/member/domain/pref-items";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { findPickData, replacePrefPicks } from "@/features/member/server/repository";
import { getCurrentPlan } from "@/features/payment/server/repository";

export interface PrefPickState {
  base:     number;           // 이용권에 포함된 기본 개수(운영진이 승인할 때 정한 값). 0 이면 아직 승인 전
  paid:     boolean;          // 결제가 확인된 이용권이 있는가. 없으면 아직 고를 수 없다
  limit:    number;           // 고를 수 있는 개수 = 기본 + 지금 쓰는 이용권의 추가 개수(최대 PREF_PICK_LIMIT.MAX). 결제 전이면 0
  required: number;           // 반드시 골라야 하는 수(limit 과 후보 수 중 작은 쪽). 이용권이 바뀌어 개수가 늘면 그만큼 다시 골라야 선택이 끝난다
  max:      number;           // 고를 수 있는 가장 많은 수. required 와 같다
  items:    ActivePrefItem[]; // 후보: 회원이 "상관없음"이 아니라 제한을 건 선호 조건
  picks:    string[];         // 지금 고른 항목 키(후보에 없는 것은 뺀다)
  done:     boolean;          // 선호 선택을 마쳤는가
}

/**
 * 회원의 선호 선택 상태. "마쳤는가"의 판정은 여기 한 곳에서만 한다(홈·매칭·선택 화면이 같이 쓴다).
 * 선호 조건은 이용권 결제가 확인된 뒤에 고른다. 고를 수 있는 개수는 저장하지 않고 계산한다:
 * 기본 개수 + 지금 쓰는 이용권의 추가 개수(이용권마다 따로이고, 먼저 받은 이용권의 소개를 다 쓰면 다음 이용권의 개수로 바뀐다), 최대 PREF_PICK_LIMIT.MAX.
 * 올해 값이 필요하므로 요청이 들어온 뒤(getCurrentMember 이후)에 불러야 한다.
 */
export async function getPrefPickState(memberId: number): Promise<PrefPickState | null> {
  const data = await findPickData(memberId);
  if (data === null) {
    return null;
  }

  const plan     = await getCurrentPlan(memberId);
  const items    = activePrefItems(data.profile, new Date().getFullYear());
  const picks    = data.picks.filter((key) => items.some((item) => item.key === key));
  const base     = data.limit;
  const paid     = plan !== null;
  const limit    = base === 0 || !paid ? 0 : Math.min(PREF_PICK_LIMIT.MAX, base + plan.pickCount);
  const required = paid ? requiredPickCount(limit, items.length) : 0;
  const max      = requiredPickCount(limit, items.length);

  return {
    base,
    paid,
    limit,
    required,
    max,
    items,
    picks,
    done: paid && base > 0 && picks.length >= required && picks.length <= max,
  };
}

export type SavePicksResult = { ok: true } | { ok: false; message: string; status: number };

/** 선호 선택 저장. 이용권 결제가 확인된 뒤에만 할 수 있고, 후보 안의 항목을 기본 개수(required) 이상, 고를 수 있는 수(max) 이하로 골라야 한다. */
export async function savePrefPicks(memberId: number, keys: unknown): Promise<SavePicksResult> {
  const state = await getPrefPickState(memberId);
  if (state === null || !state.paid || state.limit === 0) {
    return { ok: false, message: "이용권 결제가 확인된 뒤에 선호 조건을 고를 수 있어요.", status: 409 };
  }

  if (!Array.isArray(keys) || !keys.every((k) => typeof k === "string" && PREF_KEYS.includes(k))) {
    return { ok: false, message: "선택한 항목을 다시 확인해 주세요.", status: 400 };
  }

  const unique = [...new Set(keys as string[])];
  if (!unique.every((key) => state.items.some((item) => item.key === key))) {
    return { ok: false, message: "고를 수 없는 항목이 있어요. 선호 조건을 다시 확인해 주세요.", status: 400 };
  }

  if (unique.length < state.required || unique.length > state.max) {
    return {
      ok:      false,
      message: state.required === state.max ? `중요하게 보는 조건을 ${state.required}개 골라 주세요.` : `중요하게 보는 조건을 ${state.required}~${state.max}개 골라 주세요.`,
      status:  400,
    };
  }

  await replacePrefPicks(memberId, unique);

  return { ok: true };
}
