import { notFound } from "next/navigation";

/**
 * /admin 아래의 없는 주소(예: /admin/abc)를 관리자 404 화면(admin/not-found.tsx)으로 보낸다.
 * 이게 없으면 맞는 라우트가 없는 주소로 취급돼 회원 사이트의 404 화면이 나온다.
 */
export default function AdminUnknownPage() {
  notFound();
}
