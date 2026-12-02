import "server-only";
import { normalizePhone } from "@/domain/phone";
import { PHOTO_KIND } from "@/domain/member-options";
import {
  createMember,
  findAccountByPhone,
  recordLoginFailure,
  recordLoginSuccess,
  type PhotoToSave,
} from "@/server/repositories/member";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/server/password";
import { deletePhotos, detectImageMime, savePhoto } from "@/server/storage/photo-storage";
import type { SignupInput } from "@/server/validators/signup";
import { MEMBER_STATUS } from "@/domain/member-options";
import { createSession } from "@/server/services/session";

export type AuthResult =
  | { ok: true }
  | { ok: false; message: string; status: number };

const LOGIN_FAILED = "휴대폰 번호 또는 비밀번호를 다시 확인해 주세요.";

export async function login(phoneInput: string, password: string): Promise<AuthResult> {
  const phone   = normalizePhone(phoneInput);
  const account = phone === null ? null : await findAccountByPhone(phone);

  if (account === null) {
    await burnPasswordCheck(password);

    return { ok: false, message: LOGIN_FAILED, status: 401 };
  }

  if (account.lockedUntil !== null && account.lockedUntil.getTime() > Date.now()) {
    return { ok: false, message: "로그인 시도가 많아 잠시 막아 두었어요. 10분 뒤에 다시 시도해 주세요.", status: 429 };
  }

  if (!(await verifyPassword(password, account.passwordHash))) {
    await recordLoginFailure(account.id);

    return { ok: false, message: LOGIN_FAILED, status: 401 };
  }

  if (account.status === MEMBER_STATUS.SUSPENDED) {
    return { ok: false, message: "지금은 이용이 제한된 계정이에요. 운영팀에 문의해 주세요.", status: 403 };
  }

  await recordLoginSuccess(account.id);
  await createSession(account.id);

  return { ok: true };
}

/** 사진 파일을 먼저 저장하고 DB 에 기록한다. DB 저장이 실패하면 저장한 파일을 지운다. */
export async function signup(input: SignupInput): Promise<AuthResult> {
  const saved: PhotoToSave[] = [];
  let   memberId: number;

  try {
    const groups = [
      { kind: PHOTO_KIND.FACE,  files: input.facePhotos },
      { kind: PHOTO_KIND.STYLE, files: input.stylePhotos },
    ];

    for (const { kind, files } of groups) {
      for (const [index, file] of files.entries()) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const mime  = detectImageMime(bytes);
        if (mime === null) {
          await deletePhotos(saved.map((p) => p.fileKey));

          return { ok: false, message: "JPG, PNG, WEBP 사진만 올릴 수 있어요.", status: 400 };
        }

        const fileKey = await savePhoto(bytes, mime);
        saved.push({ kind, sortOrder: index + 1, fileKey, mime, sizeBytes: bytes.length });
      }
    }

    const created = await createMember(input, await hashPassword(input.password), saved);
    if (created === "duplicate_phone") {
      await deletePhotos(saved.map((p) => p.fileKey));

      return { ok: false, message: "이미 가입된 휴대폰 번호예요. 로그인해 주세요.", status: 409 };
    }

    memberId = created.id;
  } catch (error) {
    await deletePhotos(saved.map((p) => p.fileKey));
    throw error;
  }

  // 가입이 끝난 뒤의 실패(세션 생성)로는 이미 DB 에 기록된 사진 파일을 지우지 않는다.
  await createSession(memberId);

  return { ok: true };
}
