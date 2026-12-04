import Link from "next/link";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";

/**
 * 관리자 목록의 회원 이름. 누르면 회원 상세를 새 창으로 연다(보던 목록·필터를 잃지 않게).
 * 탈퇴 회원(이름이 WITHDRAWN_NAME, 프로필이 지워짐)은 볼 정보가 없으므로 누를 수 없는 글자로 보여 준다.
 */
export function MemberNameLink({ id, name, className = "" }: { id: number; name: string; className?: string }) {
  if (name === WITHDRAWN_NAME) {
    return <span className={`adm-name-withdrawn ${className}`} title="탈퇴한 회원이라 볼 수 있는 정보가 없어요">{name}</span>;
  }

  return (
    <Link href={`/admin/members/${id}`} target="_blank" rel="noopener" className={`adm-name-link ${className}`} title="새 창에서 회원 상세 열기">
      {name}
    </Link>
  );
}
