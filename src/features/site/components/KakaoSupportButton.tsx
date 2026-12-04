import Image from "next/image";
import { KAKAO_SUPPORT_URL } from "@/features/site/domain/site";

export function KakaoSupportButton({ className = "", compact = false, outline = false }: {
  className?: string;
  compact?:   boolean;
  outline?:   boolean;
}) {
  const background = outline ? "bg-white" : "bg-brand-50 hover:bg-brand-100";
  const size       = compact ? "size-11 shrink-0" : "min-h-12 w-full gap-2.5 px-4 py-2 text-base";

  return (
    <a
      href={KAKAO_SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="카카오톡 1:1 문의 (새 창)"
      className={`inline-flex items-center justify-center rounded-2xl border border-brand-200 text-center font-bold break-keep text-zinc-900 transition hover:border-brand-300 focus-visible:outline-brand-700 ${background} ${size} ${className}`}
    >
      <Image src="/images/kakaotalk.svg" alt="" width={34} height={35} className="h-auto w-6 shrink-0" unoptimized />
      {compact ? null : "카카오톡 1:1 문의"}
    </a>
  );
}
