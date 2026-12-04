import type { ReactNode } from "react";

/**
 * 마우스를 올리거나 키보드로 포커스하면 설명이 뜨는 말풍선. children 이 있으면 그것에, 없으면 물음표 아이콘에 붙는다.
 * 스타일은 admin.css 의 .adm-tip (색은 --adm-* 변수).
 */
export function HintTip({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <span className="adm-tip" tabIndex={0} aria-label={text}>
      {children ?? <i className="ti ti-help-circle text-secondary" />}
      <span className="adm-tip-body" role="tooltip">{text}</span>
    </span>
  );
}
