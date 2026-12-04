import "./(site)/globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusScreen } from "@/shared/components/StatusScreen";
import { primaryButtonClass } from "@/shared/components/form-ui";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요" };

/**
 * 어떤 라우트에도 맞지 않는 주소(예: /abc)의 404. 루트 레이아웃이 둘(회원 (site), 관리자 admin)이라 하나로 합칠 수 없어서
 * 레이아웃을 거치지 않는 이 파일을 쓴다. (next.config.ts 의 experimental.globalNotFound)
 * 회원 사이트와 같은 모양을 쓰므로 전역 CSS 와 폰트를 직접 불러온다.
 */
export default function GlobalNotFound() {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"
        />
      </head>
      <body className="bg-app min-h-full flex flex-col">
        <StatusScreen code="404" title="페이지를 찾을 수 없어요" message="주소가 바뀌었거나 없는 페이지예요. 주소를 다시 확인해 주세요.">
          <Link href="/" className={primaryButtonClass + " text-center"}>
            처음으로
          </Link>
        </StatusScreen>
      </body>
    </html>
  );
}
