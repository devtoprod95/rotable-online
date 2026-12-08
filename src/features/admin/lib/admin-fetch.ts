"use client";

import { readResult, toInit, type RequestOptions, type RequestResult } from "@/shared/lib/request";

/**
 * 관리자 화면의 모든 AJAX 요청은 fetch 대신 이 함수를 쓴다.
 * 요청이 진행되는 동안 AdminProgress(app/admin/layout.tsx)가 위쪽 진행 막대를 보여 주고,
 * 저장·삭제·승인처럼 데이터를 바꾸는 요청(GET 이 아닌 것)은 화면 전체에 "처리 중" 표시를 덮어 중복 클릭을 막는다.
 */
let pending  = 0; // 진행 중인 요청 수
let mutating = 0; // 그중 데이터를 바꾸는 요청 수

const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export const subscribeProgress = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

/** "진행 중:바꾸는 중" 문자열. 값이 같으면 같은 문자열이라 React 가 불필요하게 다시 그리지 않는다. */
export const progressSnapshot = (): string => `${pending}:${mutating}`;

export async function adminFetch(input: string, init?: RequestInit): Promise<Response> {
  const changes = (init?.method ?? "GET").toUpperCase() !== "GET";

  pending  += 1;
  mutating += changes ? 1 : 0;
  emit();

  try {
    return await fetch(input, init);
  } finally {
    pending  -= 1;
    mutating -= changes ? 1 : 0;
    emit();
  }
}

/** 관리자 화면 요청: adminFetch(진행 표시) + 공통 응답 처리(src/shared/lib/request.ts). 예외를 던지지 않는다. */
export const adminRequest = <T = unknown>(url: string, options: RequestOptions = {}): Promise<RequestResult<T>> =>
  readResult<T>(() => adminFetch(url, toInit(options)), options.fallback);
