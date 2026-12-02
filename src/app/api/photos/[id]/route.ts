import { apiFail } from "@/lib/api-response";
import { findOwnPhoto } from "@/server/repositories/member";
import { getCurrentMember } from "@/server/services/session";
import { readPhoto } from "@/server/storage/photo-storage";

/**
 * 회원 사진. 지금은 본인 사진만 볼 수 있다.
 * (소개받은 상대의 사진 공개 규칙은 소개 기능을 만들 때 이 라우트에 추가한다.)
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await getCurrentMember();
  if (member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  const photoId = Number((await params).id);
  const photo   = Number.isInteger(photoId) ? await findOwnPhoto(photoId, member.id) : null;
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
