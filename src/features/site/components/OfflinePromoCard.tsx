import { connection } from "next/server";
import { Suspense } from "react";
import { getOfflineEventUrl } from "@/features/marketing/server/repository";

/**
 * 오프라인 로테이블 홍보 카드. 누르면 신청 페이지를 새 탭으로 연다(보던 화면이 사라지지 않게).
 * 주소는 관리자 운영 > 홍보 > 오프라인 주소 설정(marketing_settings)에서 고치고, 비워 두면 카드를 숨긴다.
 * 모바일: 아이콘·문구가 위, 버튼이 아래 전체 폭(48px). 데스크톱(sm 이상): 문구 왼쪽, 버튼 오른쪽 한 줄.
 * compact 는 로그인·회원 홈·내 정보처럼 좁은 칸에 두는 작은 모양이라 화면 폭과 관계없이 늘 위아래로 쌓는다.
 * 주소를 요청할 때 읽으므로 Suspense 안에서 그린다(읽는 동안은 비워 둔다).
 */
export function OfflinePromoCard({ compact = false }: { compact?: boolean }) {
  return (
    <Suspense fallback={null}>
      <PromoBody compact={compact} />
    </Suspense>
  );
}

async function PromoBody({ compact }: { compact: boolean }) {
  await connection(); // 관리자가 바꾼 주소를 빌드가 아니라 요청 때 읽는다
  const url = await getOfflineEventUrl();
  if (url === "") {
    return null;
  }

  return (
    <section className={`card-soft flex flex-col gap-4 rounded-3xl border border-brand-200 bg-white ${compact ? "p-5" : "p-6 sm:flex-row sm:items-center sm:p-8"}`}>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-2xl" aria-hidden="true">🍷</span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-brand-700">오프라인 로테이블</p>
          <h3 className={`font-extrabold break-keep text-zinc-900 ${compact ? "text-base" : "text-xl"}`}>얼굴 보고 대화하는 만남도 있어요</h3>
          <p className="mt-1 text-sm leading-relaxed break-keep text-zinc-600">
            운영진이 직접 진행하는 1:1 로테이션 소개팅 또는 와인파티예요. 한자리에서 여러 분과 차례로 이야기해 보세요.
          </p>
        </div>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={`btn-jelly inline-flex min-h-12 w-full shrink-0 items-center justify-center rounded-2xl px-6 text-base font-bold whitespace-nowrap text-white ${compact ? "" : "sm:w-auto"}`}
      >
        오프라인 일정 보기 ↗
      </a>
    </section>
  );
}
