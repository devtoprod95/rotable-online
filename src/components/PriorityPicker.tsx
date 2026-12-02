"use client";

import { useState } from "react";

/**
 * 항목을 누른 순서대로 1, 2, 3… 우선순위를 매긴다. 다시 누르면 해제된다.
 * 선택한 순서대로 hidden input 을 내보내 서버가 배열 순서를 우선순위로 저장한다.
 */
export function PriorityPicker({ name, options }: { name: string; options: readonly string[] }) {
  const [selected, setSelected] = useState<string[]>([]);

  function toggle(option: string) {
    setSelected((prev) => (prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option]));
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const rank = selected.indexOf(option) + 1;

        return (
          <button
            key={option}
            type="button"
            onClick={() => toggle(option)}
            aria-pressed={rank > 0}
            className={
              "rounded-full border px-3.5 py-2 text-sm " +
              (rank > 0
                ? "border-rose-500 bg-rose-50 text-rose-700"
                : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300")
            }
          >
            {rank > 0 ? `${rank}. ` : ""}
            {option}
          </button>
        );
      })}
      {selected.map((value) => (
        <input key={value} type="hidden" name={name} value={value} />
      ))}
    </div>
  );
}
