import "server-only";
import { LIMITS, PHOTO_KIND } from "@/domain/member-options";
import { hashPassword, verifyPassword } from "@/server/password";
import { applyPhotoPlans, findPasswordHash, updatePasswordHash, withdrawMember } from "@/server/repositories/member";
import { storePhotos } from "@/server/services/auth";
import { deletePhotos } from "@/server/storage/photo-storage";

export type EditResult = { ok: true } | { ok: false; message: string; status: number };

/** 한 종류의 사진 요청. layout 은 최종 순서(숫자=그대로 둘 기존 사진 id, null=새로 올린 사진), files 는 새로 올린 파일(layout 의 null 순서대로). */
export interface PhotoChange {
  layout: (number | null)[];
  files:  File[];
}

/**
 * 프로필 사진 수정: 바뀐 사진만 반영한다. 새 사진은 먼저 저장하고, DB 를 한 번에 바꾼 뒤 빠진 사진의 파일만 지운다.
 * 그대로 둔 사진은 파일도 기록도 건드리지 않는다. 실패하면 새로 저장한 파일을 지운다.
 */
export async function changePhotos(memberId: number, phone: string, face: PhotoChange, style: PhotoChange): Promise<EditResult> {
  if (face.layout.length !== LIMITS.FACE_PHOTO_COUNT) {
    return { ok: false, message: `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장이 필요합니다.`, status: 400 };
  }

  if (style.layout.length < LIMITS.STYLE_PHOTO_MIN || style.layout.length > LIMITS.STYLE_PHOTO_MAX) {
    return { ok: false, message: `스타일 사진은 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장이 필요합니다.`, status: 400 };
  }

  if ([...face.files, ...style.files].some((f) => f.size > LIMITS.PHOTO_MAX_BYTES)) {
    return { ok: false, message: "사진은 한 장당 5MB 이하여야 합니다.", status: 400 };
  }

  const badLayout = [face, style].some((c) => c.layout.filter((id) => id === null).length !== c.files.length);
  if (badLayout) {
    return { ok: false, message: "잘못된 요청입니다.", status: 400 };
  }

  const stored = await storePhotos(phone, [
    { kind: PHOTO_KIND.FACE,  files: face.files },
    { kind: PHOTO_KIND.STYLE, files: style.files },
  ]);
  if (!stored.ok) {
    return stored;
  }

  const added = (kind: string) => stored.saved.filter((p) => p.kind === kind);
  let removed: Awaited<ReturnType<typeof applyPhotoPlans>>;

  try {
    removed = await applyPhotoPlans(memberId, [
      { kind: PHOTO_KIND.FACE,  layout: face.layout,  added: added(PHOTO_KIND.FACE) },
      { kind: PHOTO_KIND.STYLE, layout: style.layout, added: added(PHOTO_KIND.STYLE) },
    ]);
  } catch (error) {
    await deletePhotos(stored.saved.map((p) => p.fileKey));
    throw error;
  }

  if (removed === "invalid") {
    await deletePhotos(stored.saved.map((p) => p.fileKey));

    return { ok: false, message: "잘못된 요청입니다.", status: 400 };
  }

  await deletePhotos(removed).catch((error) => console.error("예전 사진 파일 삭제 실패", error));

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

/**
 * 회원 탈퇴. 비밀번호를 다시 확인한 뒤 지울 수 있는 정보를 모두 지우고(withdrawMember), 사진 파일을 저장소에서 지운다.
 * 다른 회원에게 보이는 소개 기록은 남아 "탈퇴 회원"으로 보인다. 결제 확인 중인 내 주문이 있으면 탈퇴를 막는다.
 */
export async function withdraw(memberId: number, password: string): Promise<EditResult> {
  const hash = await findPasswordHash(memberId);
  if (hash === null || !(await verifyPassword(password, hash))) {
    return { ok: false, message: "비밀번호가 맞지 않아요.", status: 400 };
  }

  const result = await withdrawMember(memberId);
  if (!result.ok) {
    return {
      ok:      false,
      message: "결제 확인 중인 주문이 있어 지금은 탈퇴할 수 없어요. 확인이 끝난 뒤에 다시 시도하거나 문의해 주세요.",
      status:  409,
    };
  }

  // 기록은 이미 지워졌으므로 파일 삭제가 실패해도 탈퇴는 끝난 것으로 본다.
  await deletePhotos(result.fileKeys).catch((error) => console.error("탈퇴 회원 사진 파일 삭제 실패", error));

  return { ok: true };
}
