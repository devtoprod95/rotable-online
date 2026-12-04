"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useId, useOptimistic } from "react";
import type { SearchOption } from "./SearchForm";

export function SortSelect({ action, value, options }: {
  action:  string;
  value:   string;
  options: readonly SearchOption[];
}) {
  const id                        = useId();
  const router                    = useRouter();
  const searchParams              = useSearchParams();
  const [selection, setSelection] = useOptimistic(value);

  function changeSort(nextSort: string) {
    const params = new URLSearchParams(searchParams?.toString());

    params.delete("page");
    if (nextSort === options[0]?.value) {
      params.delete("sort");
    } else {
      params.set("sort", nextSort);
    }

    const query = params.toString();
    startTransition(() => {
      setSelection(nextSort);
      router.push(query ? `${action}?${query}` : action, { scroll: false });
    });
  }

  return (
    <div className="d-flex align-items-center gap-2">
      <label htmlFor={id} className="form-label text-nowrap mb-0">정렬</label>
      <select
        id={id}
        value={selection}
        className="form-select w-auto"
        onChange={(event) => changeSort(event.currentTarget.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}
