import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiServerError } from "@/features/system/server/api-error";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { changePhotos, type PhotoChange } from "@/features/member/server/member-profile";

/** 사진 6장(2 + 최대 4) × 1MB(LIMITS.PHOTO_MAX_BYTES) 보다 넉넉하게 잡은 값(예전 5MB 기준)에 필드 여유를 더한 요청 크기 상한 */
const MAX_BODY_BYTES = 35 * 1024 * 1024;

const files = (form: FormData, key: string): File[] => form.getAll(key).filter((v): v is File => v instanceof File && v.size > 0);

/** `${kind}Layout`(JSON 배열: 기존 사진 id 또는 null)과 `${kind}Photos`(새 파일)를 읽는다. 형식이 틀리면 null. */
function parseChange(form: FormData, kind: "face" | "style"): PhotoChange | null {
  try {
    const layout: unknown = JSON.parse(String(form.get(`${kind}Layout`) ?? ""));
    const valid           = Array.isArray(layout) && layout.every((id) => id === null || Number.isInteger(id));

    return valid ? { layout: layout as (number | null)[], files: files(form, `${kind}Photos`) } : null;
  } catch {
    return null;
  }
}

/** 내 정보에서 프로필 사진 수정. 얼굴·스타일 각각 최종 순서(`faceLayout`·`styleLayout`: 기존 사진 id 또는 null 의 JSON 배열)와 새로 올린 파일만 받는다. */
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

  const face  = parseChange(form, "face");
  const style = parseChange(form, "style");
  if (face === null || style === null) {
    return apiFail("잘못된 요청입니다.");
  }

  try {
    const result = await changePhotos(member.id, member.phone, face, style);

    return result.ok ? apiSuccess(null, "사진을 저장했어요.") : apiFail(result.message, result.status);
  } catch (error) {
    return apiServerError(error, { route: "/api/member/photos", label: "사진 수정 실패", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
  }
}
