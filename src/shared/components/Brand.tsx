import Image from "next/image";
import Link from "next/link";

/**
 * 로고 + 워드마크. 로고 이미지는 항상 이 컴포넌트로만 넣는다.
 * 워드마크는 "Rotable"(로고 글꼴) + 작은 "online" 알약.
 */
export function Brand({ size = 44, href = "/", compact = false }: { size?: number; href?: string | null; compact?: boolean }) {
  const body = (
    <span className="inline-flex items-center gap-2">
      {/* unoptimized: 최적화 캐시를 거치지 않아 로고 파일을 바꾸면 바로 반영된다(같은 주소라 캐시가 예전 그림을 보여 줬다). */}
      <Image src={size <= 48 ? "/images/logo-sm.png" : "/rotable-logo.png"} alt="" width={size} height={size} priority unoptimized className="object-contain" />
      {/* online 알약은 Rotable 옆 한 줄. 헤더 목차와 겹치지 않게 목차는 xl 미만에서 로고 아래 줄로 내린다(LandingSectionNav). */}
      <span className="inline-flex items-center gap-1.5">
        {/* rotable 오프라인 로고와 같은 표기: 로고 글꼴, 검정, 약간 넓은 자간, 글자 기준선 보정 */}
        <span className={"font-brand leading-none tracking-wide text-zinc-900 " + (compact ? "translate-y-px text-xl" : "translate-y-0.5 text-3xl")}>
          Rotable
        </span>
        <span
          className={
            "rounded-full bg-brand-500 font-bold leading-none text-white " +
            (compact ? "px-1.5 py-[3px] text-[10px]" : "px-2 py-1 text-xs")
          }
        >
          online
        </span>
      </span>
    </span>
  );

  return href === null ? body : (
    <Link href={href} aria-label="Rotable Online 홈">
      {body}
    </Link>
  );
}
