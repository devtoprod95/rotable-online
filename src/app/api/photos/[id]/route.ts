import { apiFail } from "@/lib/api-response";
import { findOwnPhoto, findPhotoById } from "@/server/repositories/member";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { canAccess, getCurrentAdmin } from "@/server/services/admin-session";
import { getCurrentMember } from "@/server/services/session";
import { readPhoto } from "@/server/storage/photo-storage";

/**
 * 회원 사진. 회원은 본인 사진만, 회원 관리 권한이 있는 관리자는 모든 회원의 사진을 볼 수 있다.
 * (소개받은 상대의 사진 공개 규칙은 소개 기능을 만들 때 이 라우트에 추가한다.)
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getCurrentAdmin();
  const admin  = viewer !== null && canAccess(viewer, ADMIN_PAGE.MEMBERS);
  const member = admin ? null : await getCurrentMember();
  if (!admin && member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  const photoId = Number((await params).id);
  const photo   = !Number.isInteger(photoId)
    ? null
    : admin
      ? await findPhotoById(photoId)
      : await findOwnPhoto(photoId, member!.id);
  if (photo === null) {
    return apiFail("사진을 찾을 수 없습니다.", 404);
  }

  return new Response(Buffer.from(await readPhoto(photo.fileKey)), {
    headers: {
      "Content-Type":           photo.mime,
      "Cache-Control":          "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
