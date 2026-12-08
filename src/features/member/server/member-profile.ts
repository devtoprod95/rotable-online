import "server-only";
import { LIMITS, MEMBER_STATUS, PHOTO_KIND } from "@/features/member/domain/member-options";
import { normalizePhone } from "@/shared/lib/phone";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/features/auth/server/password";
import { applyPhotoPlans, findAccountByPhone, findPasswordHash, recordLoginFailure, updatePasswordHash, withdrawMember } from "@/features/member/server/repository";
import { storePhotos } from "@/features/auth/server/auth";
import { deletePhotos } from "@/features/member/server/photo-storage";
import { reapplyReturnedTickets } from "@/features/introduction/server/repository";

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
    return { ok: false, message: "사진은 한 장당 1MB 이하여야 합니다. 다시 올려 주세요(앱이 자동으로 줄여 올려요).", status: 400 };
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
 * 다른 회원에게 보이는 소개 기록은 남아 "탈퇴 회원"으로 보인다.
 */
export async function withdraw(memberId: number, password: string): Promise<EditResult> {
  const hash = await findPasswordHash(memberId);
  if (hash === null || !(await verifyPassword(password, hash))) {
    return { ok: false, message: "비밀번호가 맞지 않아요.", status: 400 };
  }

  const result = await withdrawMember(memberId);
  // 탈퇴한 회원과 서로 매칭 희망이었고 매칭권을 샀던 분은 매칭권을 돌려받는다. 다른 미구매 매칭이 있으면 바로 쓴다.
  await reapplyReturnedTickets([memberId]).catch((error) => console.error("탈퇴 후 매칭권 반환 처리 실패", error));
  // 기록은 이미 지워졌으므로 파일 삭제가 실패해도 탈퇴는 끝난 것으로 본다.
  await deletePhotos(result.fileKeys).catch((error) => console.error("탈퇴 회원 사진 파일 삭제 실패", error));

  return { ok: true };
}

/**
 * 정지된 회원의 탈퇴. 정지된 회원은 로그인할 수 없어 내 정보의 탈퇴를 쓸 수 없으므로, 로그인 화면의 정지 안내에서 휴대폰 번호·비밀번호로 직접 탈퇴한다.
 * 정지된 계정만 된다(그 밖의 회원은 로그인한 뒤 내 정보에서 탈퇴한다). 비밀번호가 틀리면 로그인 실패처럼 기록한다.
 */
export async function withdrawSuspended(phoneInput: string, password: string): Promise<EditResult> {
  const phone   = normalizePhone(phoneInput);
  const account = phone === null ? null : await findAccountByPhone(phone);

  if (account === null || account.status !== MEMBER_STATUS.SUSPENDED) {
    if (account === null) {
      await burnPasswordCheck(password);
    }

    return { ok: false, message: "정지된 계정만 이곳에서 탈퇴할 수 있어요.", status: 409 };
  }

  if (account.lockedUntil !== null && account.lockedUntil.getTime() > Date.now()) {
    return { ok: false, message: "로그인 시도가 많아 잠시 막아 두었어요. 10분 뒤에 다시 시도해 주세요.", status: 429 };
  }

  const result = await withdraw(account.id, password);
  if (!result.ok) {
    await recordLoginFailure(account.id);

    return { ok: false, message: result.message, status: result.status };
  }

  return { ok: true };
}
