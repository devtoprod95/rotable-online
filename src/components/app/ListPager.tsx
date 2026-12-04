import Link from "next/link";

/** 회원 화면 목록의 이전·다음 쪽 이동. 쪽이 하나뿐이면 아무것도 그리지 않는다. hrefFor 는 쪽 번호로 주소를 만든다. */
export function ListPager({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (page: number) => string }) {
  if (pages <= 1) {
    return null;
  }

  const base = "rounded-full border px-4 py-2 text-sm font-bold transition";
  const on   = `${base} border-brand-300 bg-white text-brand-600 hover:bg-brand-50`;
  const off  = `${base} border-zinc-200 bg-zinc-50 text-zinc-300`;

  return (
    <nav aria-label="쪽 이동" className="mt-4 flex items-center justify-between gap-3">
      {page > 1 ? <Link href={hrefFor(page - 1)} className={on}>← 이전</Link> : <span className={off} aria-disabled="true">← 이전</span>}
      <span className="text-sm font-semibold text-zinc-600">{page} / {pages}</span>
      {page < pages ? <Link href={hrefFor(page + 1)} className={on}>다음 →</Link> : <span className={off} aria-disabled="true">다음 →</span>}
    </nav>
  );
}
