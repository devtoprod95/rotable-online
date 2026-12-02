import { MEMBER_STATUS } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { changePhotos } from "@/server/services/member-profile";

/** 사진 6장(2 + 최대 4) × 5MB 에 필드 여유를 더한 요청 크기 상한 */
const MAX_BODY_BYTES = 35 * 1024 * 1024;

const files = (form: FormData, key: string): File[] => form.getAll(key).filter((v): v is File => v instanceof File && v.size > 0);

/** 내 정보에서 프로필 사진 수정. 얼굴 사진·스타일 사진을 새 목록(순서 포함)으로 통째로 바꾼다. */
export async function PUT(request: Request) {
  const member = await guardMember([MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return apiFail("요청 크기가 너무 큽니다. 사진 크기를 줄여 주세요.", 413);
  }

  const form = await request.formData().catch(() => null);
  if (form === null) {
    return apiFail("잘못된 요청입니다.");
  }

  try {
    const result = await changePhotos(member.id, member.phone, files(form, "facePhotos"), files(form, "stylePhotos"));

    return result.ok ? apiSuccess(null, "사진을 저장했어요.") : apiFail(result.message, result.status);
  } catch (error) {
    console.error("사진 수정 실패", error);

    return apiFail("저장하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
