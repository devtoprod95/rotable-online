import Link from "next/link";

/**
 * 관리자 로고·이름. 회원 사이트의 Brand 와 같은 모양이다: 로고 + "Rotable"(로고 글꼴, 대문자 R) + "online" 알약(소문자).
 * 거기에 "관리자" 표시를 붙인다. 관리자 화면은 Tailwind 를 쓰지 않아서 같은 값을 인라인 스타일로 적는다.
 * 글꼴(Lilita One)은 관리자 루트 레이아웃(app/admin/layout.tsx)에서 불러온다. 로고 이미지는 항상 이 컴포넌트로만 넣는다.
 */
const BRAND_COLOR = "#ff2d8a"; // 회원 사이트 globals.css 의 --color-brand-500

export function AdminBrand({ size = 36, href = "/admin", showAdmin = true }: { size?: number; href?: string | null; showAdmin?: boolean }) {
  const body = (
    <span className="d-inline-flex align-items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-sm.png" alt="" width={size} height={size} style={{ objectFit: "contain" }} />
      <span className="adm-brand-text d-inline-flex align-items-center gap-1">
        <span
          style={{
            fontFamily:    '"Lilita One", "Pretendard Variable", sans-serif',
            fontSize:      "1.25rem",
            lineHeight:    1,
            letterSpacing: "0.025em",
            color:         "var(--tblr-body-color)",
            transform:     "translateY(1px)",
          }}
        >
          Rotable
        </span>
        <span
          style={{
            background:   BRAND_COLOR,
            color:        "#fff",
            fontSize:     10,
            fontWeight:   700,
            lineHeight:   1,
            padding:      "3px 6px",
            borderRadius: 999,
          }}
        >
          online
        </span>
        {showAdmin ? <span className="badge bg-dark text-white ms-1">관리자</span> : null}
      </span>
    </span>
  );

  return href === null ? (
    body
  ) : (
    <Link href={href} aria-label="Rotable Online 관리자 홈" className="text-decoration-none">
      {body}
    </Link>
  );
}
