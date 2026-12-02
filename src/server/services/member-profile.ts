import "server-only";
import { LIMITS, PHOTO_KIND } from "@/domain/member-options";
import { hashPassword, verifyPassword } from "@/server/password";
import { findPasswordHash, replaceMemberPhotos, updatePasswordHash } from "@/server/repositories/member";
import { storePhotos } from "@/server/services/auth";
import { deletePhotos } from "@/server/storage/photo-storage";

export type EditResult = { ok: true } | { ok: false; message: string; status: number };

/** 프로필 사진 수정: 새 사진을 먼저 저장하고, DB 를 한 번에 바꾼 뒤 예전 파일을 지운다. 실패하면 새 파일을 지운다. */
export async function changePhotos(memberId: number, phone: string, face: File[], style: File[]): Promise<EditResult> {
  if (face.length !== LIMITS.FACE_PHOTO_COUNT) {
    return { ok: false, message: `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장이 필요합니다.`, status: 400 };
  }

  if (style.length < LIMITS.STYLE_PHOTO_MIN || style.length > LIMITS.STYLE_PHOTO_MAX) {
    return { ok: false, message: `스타일 사진은 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장이 필요합니다.`, status: 400 };
  }

  if ([...face, ...style].some((f) => f.size > LIMITS.PHOTO_MAX_BYTES)) {
    return { ok: false, message: "사진은 한 장당 5MB 이하여야 합니다.", status: 400 };
  }

  const stored = await storePhotos(phone, [
    { kind: PHOTO_KIND.FACE,  files: face },
    { kind: PHOTO_KIND.STYLE, files: style },
  ]);
  if (!stored.ok) {
    return stored;
  }

  let oldKeys: string[];

  try {
    oldKeys = await replaceMemberPhotos(memberId, stored.saved);
  } catch (error) {
    await deletePhotos(stored.saved.map((p) => p.fileKey));
    throw error;
  }

  await deletePhotos(oldKeys).catch((error) => console.error("예전 사진 파일 삭제 실패", error));

  return { ok: true };
}

/** 비밀번호 변경: 지금 비밀번호를 확인하고, 새 비밀번호 규칙(영문·숫자 포함 8자 이상)을 지켜야 한다. */
export async function changePassword(memberId: number, current: string, next: string): Promise<EditResult> {
  const hash = await findPasswordHash(memberId);
  if (hash === null || !(await verifyPassword(current, hash))) {
    return { ok: false, message: "지금 비밀번호가 맞지 않아요.", status: 400 };
  }

  if (next.length < LIMITS.PASSWORD_MIN || next.length > LIMITS.PASSWORD_MAX || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
    return { ok: false, message: `새 비밀번호는 영문과 숫자를 포함해 ${LIMITS.PASSWORD_MIN}자 이상이어야 해요.`, status: 400 };
  }

  if (next === current) {
    return { ok: false, message: "지금 비밀번호와 다른 비밀번호를 정해 주세요.", status: 400 };
  }

  await updatePasswordHash(memberId, await hashPassword(next));

  return { ok: true };
}
