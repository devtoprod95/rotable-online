import { apiFail } from "@/shared/lib/api-response";
import { canViewMemberPhotos } from "@/features/introduction/server/repository";
import { findOwnPhoto, findPhotoById, findSharablePhoto } from "@/features/member/server/repository";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { canAccess, getCurrentAdmin } from "@/features/admin/server/admin-session";
import { getCurrentMember } from "@/features/auth/server/session";
import { readPhoto } from "@/features/member/server/photo-storage";
import { makeThumb, parseThumbWidth, readCachedThumb } from "@/features/member/server/photo-thumb";

/** 얼굴·스타일 사진의 브라우저 보관 시간(1시간). private 이라 공유 캐시에는 저장되지 않는다. */
const PROFILE_PHOTO_CACHE = "private, max-age=3600";

/**
 * 회원 사진. 회원은 본인 사진과, 소개받은 상대(또는 매칭권 결제가 확인된 나를 선택한 분)의 얼굴·스타일 사진을 볼 수 있다.
 * ?w=96|240|480|960 이면 그 너비로 줄인 JPEG 썸네일을 준다(목록용, photo-thumb.ts). 권한 확인은 썸네일도 똑같이 한다.
 * 신분증·직업 증명 사진은 본인과 관리자만 볼 수 있다. 회원 관리 권한이 있는 관리자는 모든 회원의 사진을 볼 수 있다.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getCurrentAdmin();
  const admin  = viewer !== null && canAccess(viewer, ADMIN_PAGE.MEMBERS);
  const member = admin ? null : await getCurrentMember();
  if (!admin && member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  const photoId = Number((await params).id);
  if (!Number.isInteger(photoId)) {
    return apiFail("사진을 찾을 수 없습니다.", 404);
  }

  let photo = admin ? await findPhotoById(photoId) : await findOwnPhoto(photoId, member!.id);
  if (photo === null && !admin) {
    const shared = await findSharablePhoto(photoId);
    photo        = shared !== null && (await canViewMemberPhotos(member!.id, shared.ownerId)) ? shared : null;
  }

  if (photo === null) {
    return apiFail("사진을 찾을 수 없습니다.", 404);
  }

  // 얼굴·스타일 사진만 브라우저가 잠시 보관한다(같은 사진을 캐러셀·갤러리에서 반복해서 받지 않게). 사진 id 는 교체하면 새로 생기고, 권한이 바뀌어도 늦어도 1시간 뒤에는 막힌다.
  // 신분증·직업 증명 사진은 계속 저장하지 않는다.
  const cacheControl = photo.kind === "face" || photo.kind === "style" ? PROFILE_PHOTO_CACHE : "private, no-store";

  const width = parseThumbWidth(new URL(request.url).searchParams.get("w"));
  if (width !== null) {
    const thumb = readCachedThumb(photoId, width) ?? (await makeThumb(photoId, width, await readPhoto(photo.fileKey)));
    if (thumb !== null) {
      return new Response(Buffer.from(thumb), { headers: { "Content-Type": "image/jpeg", "Cache-Control": cacheControl, "X-Content-Type-Options": "nosniff" } });
    }
  }

  return new Response(Buffer.from(await readPhoto(photo.fileKey)), {
    headers: {
      "Content-Type":           photo.mime,
      "Cache-Control":          cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
