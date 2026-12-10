"use client";

import { useState } from "react";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import type { IntroCandidateList } from "@/features/introduction/server/repository";

/**
 * 소개 후보 화면(IntroductionCandidatePicker)의 "다른 후보" 목록 상태: 쪽, 선호 조건 충족 필터, 이름·휴대폰 검색.
 * 첫 쪽은 서버가 그려 넘기고(first), 쪽·필터·검색을 바꾸면 그 쪽만 다시 불러온다.
 */
export function useCandidateList(memberId: number, first: { candidates: IntroCandidateList["candidates"]; total: number; page: number }, pageSize: number) {
  const [onlyMatched, setOnly]    = useState(true); // 선호 조건을 모두 충족한 분만
  const [query, setQuery]         = useState("");   // 이름·휴대폰 번호로 직접 찾기(입력 중인 값)
  const [searched, setSearched]   = useState("");   // 지금 목록에 적용된 검색어
  const [list, setList]           = useState(first);
  const [loading, setLoading]     = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const pageCount = Math.max(1, Math.ceil(list.total / pageSize));

  async function load(page: number, matched: boolean, q: string = searched) {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await adminRequest<IntroCandidateList>(`/api/admin/members/${memberId}/introductions?page=${page}&matched=${matched ? 1 : 0}&q=${encodeURIComponent(q)}`, { cache: "no-store", fallback: "후보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." });

      if (res.ok && res.data) {
        setList({ candidates: res.data.candidates, total: res.data.total, page: res.data.page });
        setOnly(matched);
        setSearched(q);
      } else {
        setLoadError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return { list, pageCount, onlyMatched, query, setQuery, searched, loading, loadError, load };
}
