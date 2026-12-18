"use client";

import { useState } from "react";
import { AlertModal } from "@/shared/components/ui/Modal";

export function MyScore({ score, chosenPoints, usedForRanking }: {
  score:          number;
  chosenPoints:   number;
  usedForRanking: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="flex min-h-11 w-full items-center gap-2 border-t border-zinc-100 pt-2 text-sm font-bold text-zinc-800"
        onClick={() => setOpen(true)}
      >
        내 점수
        <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">?</span>
        <span className="ml-auto text-lg font-extrabold tabular-nums text-brand-700">{score.toLocaleString("ko-KR")}점</span>
        <span className="sr-only">점수 정책 보기</span>
      </button>
      <AlertModal
        open={open}
        icon="⭐"
        title="내 점수는 어떻게 정해지나요?"
        message={
          <span className="flex flex-col gap-4 text-left text-sm leading-relaxed break-keep">
            <span>
              <strong className="mb-1 block text-zinc-900">점수가 쌓이는 방법</strong>
              {chosenPoints > 0
                ? `상대가 나에게 ‘매칭 희망’을 보내면 소개 한 건당 한 번, ${chosenPoints}점이 쌓여요.`
                : "현재는 ‘매칭 희망’을 받아도 점수가 쌓이지 않아요."}
              {" "}운영진이 점수를 올리거나 내릴 수도 있어요.
            </span>
            <span>
              <strong className="mb-1 block text-zinc-900">소개에 미치는 영향</strong>
              {usedForRanking
                ? "상대가 꼭 원하는 조건에 맞는 분들을 먼저 추천해요. 앞선 추천 기준이 같으면 점수가 높은 분을 먼저 추천해요."
                : "현재는 소개 후보의 추천 순서를 정할 때 점수를 사용하지 않아요."}
            </span>
            <span className="text-zinc-500">내 점수는 다른 회원에게 공개되지 않아요.</span>
          </span>
        }
        onClose={() => setOpen(false)}
      />
    </>
  );
}
