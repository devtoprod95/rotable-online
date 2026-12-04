"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";

/**
 * 목록 표의 한 행. 행을 누르면(키보드는 Enter) 바로 그 항목의 상세·수정 화면으로 간다.
 * 목록마다 "수정" 버튼을 따로 두지 않고 항상 이 컴포넌트를 쓴다. (docs/design/admin.md)
 */
export function ClickableRow({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();

  function onClick(event: MouseEvent<HTMLTableRowElement>) {
    if (event.target instanceof Element && event.target.closest("a, button")) return;

    router.push(href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if (event.key === "Enter" && event.target === event.currentTarget) {
      router.push(href);
    }
  }

  return (
    <tr className="adm-row-link" role="link" tabIndex={0} onClick={onClick} onKeyDown={onKeyDown}>
      {children}
    </tr>
  );
}
