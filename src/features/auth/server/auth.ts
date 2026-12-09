import "server-only";
import { normalizePhone } from "@/shared/lib/phone";
import { PHOTO_KIND, type PhotoKind, LIMITS } from "@/features/member/domain/member-options";
import {
  createMember,
  reapplyWithRegistration,
  findAccountByPhone,
  recordLoginFailure,
  recordLoginSuccess,
  type PhotoToSave,
} from "@/features/member/server/repository";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/features/auth/server/password";
import { deletePhotos, detectImageMime, savePhoto } from "@/features/member/server/photo-storage";
import type { ReapplyInput, SignupInput } from "@/features/auth/server/signup-validator";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { createSession } from "@/features/auth/server/session";

/** 정지된 계정의 안내(로그인 화면이 사유를 따로 보여 준다). at 은 정지한 날짜 문구. */
export interface SuspendedInfo {
  reason: string;
  at:     string | null;
}

export type AuthResult =
  | { ok: true }
  | { ok: false; message: string; status: number; suspended?: SuspendedInfo };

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
    return {
      ok:        false,
      message:   "이용이 정지된 계정이에요. 운영팀에 문의해 주세요.",
      status:    403,
      suspended: {
        reason: account.suspendReason !== "" ? account.suspendReason : "운영 정책에 따라 이용이 제한되었어요.",
        at:     account.suspendedAt ? account.suspendedAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : null,
      },
    };
  }

  await recordLoginSuccess(account.id);
  await createSession(account.id);

  return { ok: true };
}

export interface PhotoGroup {
  kind:  PhotoKind;
  files: File[];
}

/**
 * 올린 사진 파일을 저장소에 저장한다.
 * 1) 모든 사진의 크기(1MB)·형식을 먼저 확인한다. 하나라도 틀리면 아무것도 올리지 않고 실패를 돌려준다.
 * 2) 통과하면 모두 동시에 올린다(한 장씩 기다리지 않는다). 하나라도 실패하면 올라간 파일을 모두 지우고 오류를 다시 던진다.
 * 순서(sortOrder)는 올라간 순서가 아니라 목록 순서로 정한다.
 */
export async function storePhotos(phone: string, groups: PhotoGroup[]): Promise<{ ok: true; saved: PhotoToSave[] } | { ok: false; message: string; status: number }> {
  const items = await Promise.all(groups.flatMap(({ kind, files }) => files.map(async (file, index) => {
    const bytes = new Uint8Array(await file.arrayBuffer());

    return { kind, sortOrder: index + 1, bytes, mime: detectImageMime(bytes) };
  })));

  if (items.some((item) => item.bytes.length > LIMITS.PHOTO_MAX_BYTES)) {
    return { ok: false, message: "사진은 한 장당 1MB 이하여야 합니다. 다시 올려 주세요(앱이 자동으로 줄여 올려요).", status: 400 };
  }
  if (items.some((item) => item.mime === null)) {
    return { ok: false, message: "JPG, PNG, WEBP 사진만 올릴 수 있어요.", status: 400 };
  }

  const results = await Promise.allSettled(items.map(async ({ kind, sortOrder, bytes, mime }) => ({
    kind,
    sortOrder,
    fileKey:   await savePhoto(bytes, mime!, { phone, kind }),
    mime:      mime!,
    sizeBytes: bytes.length,
  })));
  const saved  = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");

  if (failed !== undefined) {
    await deletePhotos(saved.map((p) => p.fileKey)); // 일부만 올라갔으면 지워서 저장소에 남기지 않는다
    throw failed.reason;
  }

  return { ok: true, saved };
}

/** 가입·다시 등록 때 올리는 사진 전부(프로필 사진 + 신분증 + 직업 증명). */
const registrationPhotoGroups = (input: ReapplyInput): PhotoGroup[] => [
  { kind: PHOTO_KIND.FACE,  files: input.facePhotos },
  { kind: PHOTO_KIND.STYLE, files: input.stylePhotos },
  { kind: PHOTO_KIND.ID,    files: input.idPhotos },
  { kind: PHOTO_KIND.JOB,   files: input.jobPhotos },
];

/** 사진 파일을 먼저 저장하고 DB 에 기록한다. DB 저장이 실패하면 저장한 파일을 지운다. */
export async function signup(input: SignupInput, visitId: bigint | null = null): Promise<AuthResult> {
  const stored = await storePhotos(input.phone, registrationPhotoGroups(input));
  if (!stored.ok) {
    return stored;
  }

  let memberId: number;

  try {
    const created = await createMember(input, await hashPassword(input.password), stored.saved, visitId);
    if (created === "duplicate_phone") {
      await deletePhotos(stored.saved.map((p) => p.fileKey));

      return { ok: false, message: "이미 가입된 휴대폰 번호예요. 로그인해 주세요.", status: 409 };
    }

    memberId = created.id;
  } catch (error) {
    await deletePhotos(stored.saved.map((p) => p.fileKey));
    throw error;
  }

  // 가입이 끝난 뒤의 실패(세션 생성)로는 이미 DB 에 기록된 사진 파일을 지우지 않는다.
  // 가입 직후 바로 로그인되므로 로그인과 같이 최근 로그인·활동 시각을 남긴다.
  await recordLoginSuccess(memberId);
  await createSession(memberId);

  return { ok: true };
}

/**
 * 승인 거절된 회원의 재등록. 새 사진을 먼저 저장하고, DB 에서 프로필·사진을 한 번에 바꾼 뒤 예전 사진 파일을 지운다.
 * DB 저장이 실패하면 새로 저장한 파일을 지운다.
 */
export async function reapply(memberId: number, phone: string, input: ReapplyInput, message: string): Promise<AuthResult> {
  const stored = await storePhotos(phone, registrationPhotoGroups(input));
  if (!stored.ok) {
    return stored;
  }

  let result: Awaited<ReturnType<typeof reapplyWithRegistration>>;

  try {
    result = await reapplyWithRegistration(memberId, input, stored.saved, message);
  } catch (error) {
    await deletePhotos(stored.saved.map((p) => p.fileKey));
    throw error;
  }

  if (result === "not_rejected") {
    await deletePhotos(stored.saved.map((p) => p.fileKey));

    return { ok: false, message: "승인이 거절된 상태일 때만 다시 등록할 수 있어요.", status: 409 };
  }

  // 예전 사진 파일은 기록이 지워진 뒤에 정리한다. 여기서 실패해도 등록은 이미 끝났으므로 오류로 보지 않는다.
  await deletePhotos(result.oldFileKeys).catch((error) => console.error("예전 사진 파일 삭제 실패", error));

  return { ok: true };
}

