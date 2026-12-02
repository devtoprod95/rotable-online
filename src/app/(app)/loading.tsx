/**
 * 앱 화면(홈·매칭 결과·문의·내 정보) 사이를 이동할 때 보이는 로딩 화면.
 * 각 페이지는 로그인 회원(쿠키)을 요청 시점에 읽는다. 이 파일이 페이지를 Suspense 로 감싸서
 * 탭을 누르면 헤더·하단 탭은 그대로 두고 본문만 이 화면으로 바로 바뀐다. (Next 의 instant navigation 경고 해소)
 */
export default function AppLoading() {
  return (
    <div aria-busy="true" aria-label="불러오는 중" className="flex flex-col gap-5">
      <div className="h-8 w-32 animate-pulse rounded-xl bg-zinc-200" />
      <div className="h-36 animate-pulse rounded-3xl bg-white" />
      <div className="h-28 animate-pulse rounded-3xl bg-white" />
      <div className="h-28 animate-pulse rounded-3xl bg-white" />
    </div>
  );
}
