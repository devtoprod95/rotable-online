import "server-only";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { deflateSync } from "node:zlib";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  GENDER,
  HOBBY_OPTIONS,
  JOIN_MIN_HEIGHT,
  INCOME_OPTIONS,
  MBTI_OPTIONS,
  MEMBER_STATUS,
  PHOTO_KIND,
  PREF_PICK_LIMIT,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  joinBirthYears,
  type Gender,
  type LevelOption,
  type MemberStatus,
} from "@/features/member/domain/member-options";
import { PREF_FULL_RANGE, type MemberProfileForm } from "@/features/member/domain/member-profile-form";
import { DUMMY_PASSWORD } from "@/features/member/domain/dev-dummy";
import { VISIBILITY_FIELDS } from "@/features/member/domain/profile-visibility";
import { activePrefItems, requiredPickCount } from "@/features/member/domain/pref-items";
import { hashPassword } from "@/features/auth/server/password";
import { deletePhotos, listSharedDummyPhotos, type SharedDummyPhoto } from "@/features/member/server/photo-storage";
import { storePhotos } from "@/features/auth/server/auth";
import { insertDummyMember, type DummyActiveData, type PhotoToSave, type ProfileInput } from "@/features/member/server/repository";
import { findPlan, getPaymentSettings, type PlanRow } from "@/features/payment/server/repository";

/**
 * 로컬 개발용 더미 회원 만들기(관리자 회원 관리의 "더미 회원 추가"). 운영(NODE_ENV=production)에서는 쓰지 않는다.
 * 비밀번호는 모두 DUMMY_PASSWORD 이고, 번호는 0109 로 시작하는 임의 번호라 고정 테스트 계정(01025466499)과 겹치지 않는다. 사진은 DUMMY_PHOTO_DIR 의 male/female 폴더에 있는 파일을 골라 얼굴 2장·스타일 2장으로 붙인다(폴더가 비어 있으면 코드로 만든 임시 사람 모양 그림을 붙인다).
 * 승인 완료 더미는 기능을 바로 써 볼 수 있게 고른 이용권의 주문(결제 완료)과 선호 선택까지 만든다. 소개 수는 그 이용권의 소개 수다.
 * 선호 조건 수는 실제와 같게 기본 개수(승인 때 정함)와 이용권과 함께 산 추가 개수로 받고, 합이 PREF_PICK_LIMIT.MAX 를 넘지 않는다.
 */
export const DUMMY_COUNT_MAX = 50;

/** 상태 선택: 한 가지 상태로 통일한다. 섞어서 만들지 않는다(상태마다 필요한 데이터가 다르다). */
export type DummyStatusChoice = MemberStatus;

/** 승인 완료 더미의 이용권·선호 조건 수. */
export interface DummyActiveOptions {
  planId:     number;
  basePicks:  number; // 선호 조건 기본 개수(승인 때 정하는 값)
  extraPicks: number; // 이용권과 함께 산 추가 개수
}

/** 성별 선택: 한 가지 성별로 통일한다. */
/** 더미 회원에게 랜덤으로 주는 점수 범위. */
const DUMMY_SCORE_MIN = 1;
const DUMMY_SCORE_MAX = 10;

export type DummyGenderChoice = Gender;

const SURNAMES     = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권"];
const MALE_NAMES   = ["민준", "서준", "도윤", "하준", "지호", "준우", "현우", "지훈", "도현", "시우"];
const FEMALE_NAMES = ["서연", "지우", "하윤", "수아", "지민", "채원", "서현", "예은", "다은", "소율"];
const DETAILS      = ["강남구", "마포구", "송파구", "성동구", "분당구", "수지구", "연수구", "해운대구", "중구", "서구"];
const JOBS         = ["개발자", "간호사", "교사", "디자이너", "회계사", "마케터", "공무원", "연구원", "약사", "엔지니어"];

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** 더미 회원의 소개 세 문항(PROFILE_TEXT_FIELDS). 화면을 시험할 수 있게 몇 가지를 섞어 고른다. */
const DUMMY_PERSONALITY = [
  "더미 회원입니다. 처음엔 조용하지만 친해지면 장난도 잘 치는 편이에요. 연애할 때는 작은 약속을 지키는 걸 중요하게 생각해요.",
  "더미 회원입니다. 계획 세우는 걸 좋아하고 차분한 편이에요. 서로의 하루를 자주 나누는 연애가 편해요.",
  "더미 회원입니다. 밝고 긍정적인 편이에요. 연애에서는 솔직하게 마음을 표현하고, 다툼이 생기면 그날 풀려고 해요.",
] as const;

const DUMMY_CHARM = [
  "친구들은 저를 '잘 들어주는 사람'이라고 해요. 웃음이 많은 편이에요.",
  "요리를 잘해서 집들이 때마다 메인 요리를 맡아요. 맛집 찾는 데도 자신 있어요.",
  "운동을 꾸준히 해서 체력이 좋아요. 어디든 같이 걷고 여행하는 걸 좋아해요.",
] as const;

const DUMMY_IDEAL = [
  "대화가 잘 통하고 서로 배려하는, 따뜻한 분이면 좋겠어요.",
  "서로의 일을 응원해 주고, 주말엔 같이 소소한 데이트를 즐길 수 있는 분을 만나고 싶어요.",
  "작은 일에도 고마움을 표현하고, 솔직하게 대화할 수 있는 분이면 좋겠어요.",
] as const;
const int  = (min: number, max: number): number => min + Math.floor(Math.random() * (max - min + 1));
const some = <T,>(list: readonly T[], min: number, max: number): T[] => [...list].sort(() => Math.random() - 0.5).slice(0, int(min, max));

function dummyProfile(gender: Gender, year: number): ProfileInput {
  const range     = joinBirthYears(gender, year); // 가입 조건(JOIN_AGE)과 같은 범위
  const birthYear = int(range.from, range.to);
  const ageMin    = int(24, 32);
  const lo        = (options: { level: number }[]) => int(options[0].level, options[options.length - 1].level - 1);

  return {
    name:             pick(SURNAMES) + pick(gender === GENDER.MALE ? MALE_NAMES : FEMALE_NAMES),
    gender,
    birthYear,
    height:           gender === GENDER.MALE ? int(JOIN_MIN_HEIGHT[GENDER.MALE] ?? 168, 188) : int(155, 173),
    job:              pick(JOBS),
    region:           pick(REGION_OPTIONS.slice(0, 3)),
    regionDetail:     pick(DETAILS),
    mbti:             pick(MBTI_OPTIONS),
    isSmoker:         Math.random() < 0.2,
    drinkFrequency:   pick(DRINK_FREQUENCY_OPTIONS),
    religion:         pick(RELIGION_OPTIONS),
    hobbies:          some(HOBBY_OPTIONS, 1, 5),
    educationLevel:   int(EDUCATION_OPTIONS[0].level, EDUCATION_OPTIONS[EDUCATION_OPTIONS.length - 1].level),
    assetLevel:       int(ASSET_OPTIONS[0].level, ASSET_OPTIONS[ASSET_OPTIONS.length - 1].level),
    incomeLevel:      int(INCOME_OPTIONS[0].level, INCOME_OPTIONS[INCOME_OPTIONS.length - 1].level),
    hasCar:           Math.random() < 0.5,
    ownsHome:         Math.random() < 0.3,
    publicFields:     VISIBILITY_FIELDS.map((f) => f.key).filter(() => Math.random() < 0.5), // 공개 설정을 섞어 소개 화면을 시험할 수 있게
    personality:      pick(DUMMY_PERSONALITY),
    charm:            pick(DUMMY_CHARM),
    idealType:        pick(DUMMY_IDEAL),
    prefBirthYearMin: birthYear - 8,
    prefBirthYearMax: birthYear + 8,
    prefHeightMin:    null,
    prefHeightMax:    null,
    prefRegions:      some(REGION_OPTIONS.slice(0, 3), 0, 2),
    prefSmoker:       Math.random() < 0.5 ? "any" : "non_smoker",
    prefDrinkMax:     null,
    prefReligions:    [],
    prefEducationMin: lo(EDUCATION_OPTIONS),
    prefEducationMax: null,
    prefAssetMin:     lo(ASSET_OPTIONS),
    prefAssetMax:     null,
    prefIncomeMin:    lo(INCOME_OPTIONS),
    prefIncomeMax:    null,
    prefCarRequired:  false,
    prefHomeRequired: false,
  };
}

/** null(= DB 기본값을 쓰는 "제한 없음") 선호 범위를 판정용 값으로 채운다. 값은 PREF_FULL_RANGE·선택지 전체 범위(DB 기본값과 같다). 저장에는 쓰지 않는다. */
function withPrefDefaults(p: ProfileInput): MemberProfileForm {
  const full = (options: LevelOption[]) => ({ min: options[0].level, max: options[options.length - 1].level });

  return {
    ...p,
    prefBirthYearMin: p.prefBirthYearMin ?? PREF_FULL_RANGE.BIRTH_YEAR.min,
    prefBirthYearMax: p.prefBirthYearMax ?? PREF_FULL_RANGE.BIRTH_YEAR.max,
    prefHeightMin:    p.prefHeightMin ?? PREF_FULL_RANGE.HEIGHT.min,
    prefHeightMax:    p.prefHeightMax ?? PREF_FULL_RANGE.HEIGHT.max,
    prefDrinkMax:     p.prefDrinkMax ?? DRINK_FREQUENCY_OPTIONS[DRINK_FREQUENCY_OPTIONS.length - 1],
    prefEducationMin: p.prefEducationMin ?? full(EDUCATION_OPTIONS).min,
    prefEducationMax: p.prefEducationMax ?? full(EDUCATION_OPTIONS).max,
    prefAssetMin:     p.prefAssetMin ?? full(ASSET_OPTIONS).min,
    prefAssetMax:     p.prefAssetMax ?? full(ASSET_OPTIONS).max,
    prefIncomeMin:    p.prefIncomeMin ?? full(INCOME_OPTIONS).min,
    prefIncomeMax:    p.prefIncomeMax ?? full(INCOME_OPTIONS).max,
  };
}

/**
 * 승인 완료 더미의 이용권 주문·선호 선택. 고를 수 있는 수(기본 + 추가, 최대 MAX)와 후보 수 중 작은 쪽만큼 후보 중에서 고른다.
 * 금액은 실제 주문과 같게 이용권 가격 + 선호 조건 추가 가격 × 추가 개수다.
 */
function dummyActiveData(plan: PlanRow, options: DummyActiveOptions, prefPickPrice: number, profile: ProfileInput, year: number): DummyActiveData {
  const items = activePrefItems(withPrefDefaults(profile), year);
  const limit = Math.min(PREF_PICK_LIMIT.MAX, options.basePicks + options.extraPicks);
  const count = requiredPickCount(limit, items.length);
  const picks = some(items.map((item) => item.key), count, count);

  return {
    prefPickLimit: options.basePicks,
    plan:          { id: plan.id, profileCount: plan.profileCount },
    pickCount:     options.extraPicks,
    amount:        plan.price + prefPickPrice * options.extraPicks,
    picks,
  };
}

const DUMMY_FACE_COUNT  = 2;
const DUMMY_STYLE_COUNT = 2;

/** 더미 사진을 넣어 두는 폴더(성별별 male/female). 파일은 git 에 올리지 않는다. */
const dummyPhotoRoot = (): string => resolve(/*turbopackIgnore: true*/ process.env.DUMMY_PHOTO_DIR ?? "./storage/dummy-photos");

/** 성별 폴더의 이미지 파일(jpg·png·webp)을 읽는다. 폴더가 없거나 비어 있으면 빈 배열. */
async function loadDummyPhotos(gender: Gender): Promise<File[]> {
  const dir   = join(/*turbopackIgnore: true*/ dummyPhotoRoot(), gender === GENDER.MALE ? "male" : "female");
  const names = (await readdir(dir).catch(() => [] as string[])).filter((name) => /\.(jpe?g|png|webp)$/i.test(name)).sort();

  return Promise.all(names.map(async (name) => new File([new Uint8Array(await readFile(join(/*turbopackIgnore: true*/ dir, name)))], name)));
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }

  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) {
    c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  }

  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  tail.writeUInt32BE(crc32(body));

  return Buffer.concat([head, body, tail]);
}

/** hue(0~360) 의 색을 밝기 l(0~1)로 만든 RGB. */
function hsl(hue: number, l: number): [number, number, number] {
  const a = 0.45 * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min((n + hue / 30) % 12 - 3, 9 - ((n + hue / 30) % 12), 1))));

  return [f(0), f(8), f(4)];
}

/** 사진이 없을 때 쓰는 임시 그림: 색 배경에 사람 모양(머리·어깨) 실루엣. 외부 라이브러리 없이 PNG 로 직접 만든다. */
function placeholderPng(): Uint8Array {
  const w   = 240;
  const h   = 320;
  const hue = int(0, 359);
  const raw = Buffer.alloc((w * 3 + 1) * h);

  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const head      = ((x - w / 2) / 52) ** 2 + ((y - h * 0.36) / 62) ** 2 <= 1;
      const body      = ((x - w / 2) / 105) ** 2 + ((y - h * 0.98) / 120) ** 2 <= 1;
      const [r, g, b] = head || body ? hsl(hue, 0.92) : hsl((hue + 30 * (y / h)) % 360, 0.72 - 0.18 * (y / h));
      const at = y * (w * 3 + 1) + 1 + x * 3;
      raw[at]     = r;
      raw[at + 1] = g;
      raw[at + 2] = b;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header[8] = 8; // 비트 깊이
  header[9] = 2; // RGB

  return new Uint8Array(Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]));
}

/**
 * 얼굴 2장, 스타일 2장을 고른다. 파일명이 face 로 시작하면 얼굴, style 로 시작하면 스타일 사진으로 쓰고,
 * 그런 파일이 없는 쪽은 폴더의 모든 파일에서 고른다. 사진이 모자라면 같은 사진을 다시 쓰고, 폴더가 비어 있으면 임시 그림을 새로 만든다.
 */
function pickDummyPhotoGroups(files: File[]) {
  const pool   = files.length > 0 ? files : Array.from({ length: DUMMY_FACE_COUNT + DUMMY_STYLE_COUNT }, (_, i) => new File([placeholderPng() as BlobPart], `dummy-${i}.png`));
  const byKind = (prefix: string): File[] => {
    const own = pool.filter((f) => f.name.startsWith(prefix));

    return own.length > 0 ? own : pool;
  };
  const take   = (list: File[], count: number): File[] => [...list].sort(() => Math.random() - 0.5).slice(0, count).concat(list).slice(0, count);

  return [
    { kind: PHOTO_KIND.FACE,  files: take(byKind("face"), DUMMY_FACE_COUNT) },
    { kind: PHOTO_KIND.STYLE, files: take(byKind("style"), DUMMY_STYLE_COUNT) },
  ];
}

/**
 * Firebase 공용 경로에 올려 둔 더미 사진(listSharedDummyPhotos)에서 얼굴 2장·스타일 2장을 골라, 파일을 새로 올리지 않고 그 위치만 가리킨다.
 * 공용 사진이 없으면 null(폴더 사진을 올리는 예전 방식으로 만든다).
 */
function pickSharedDummyPhotos(shared: SharedDummyPhoto[]): PhotoToSave[] | null {
  const faces  = shared.filter((p) => p.kind === "face");
  const styles = shared.filter((p) => p.kind === "style");
  if (faces.length === 0 || styles.length === 0) {
    return null;
  }

  const take = <T,>(list: T[], count: number): T[] => [...list].sort(() => Math.random() - 0.5).concat(list).slice(0, count);

  return [
    ...take(faces, DUMMY_FACE_COUNT).map((p, i) => ({ kind: PHOTO_KIND.FACE, sortOrder: i + 1, fileKey: p.fileKey, mime: p.mime, sizeBytes: p.sizeBytes })),
    ...take(styles, DUMMY_STYLE_COUNT).map((p, i) => ({ kind: PHOTO_KIND.STYLE, sortOrder: i + 1, fileKey: p.fileKey, mime: p.mime, sizeBytes: p.sizeBytes })),
  ];
}

/** 더미 회원 만들기 결과. 못 만든 인원은 이유별로 센다(관리자 화면에 그대로 알린다). */
export interface DummyCreateResult {
  created:        number;
  duplicatePhone: number; // 임의 휴대폰 번호가 5번 연속 이미 있는 번호와 겹침
  duplicatePhoto: number; // 고른 사진의 위치(member_photos.file_key)를 다른 회원이 이미 씀
}

/** 더미 회원을 count 명 만든다. 만든 인원과 못 만든 이유를 돌려준다. */
export async function createDummyMembers(
  count:         number,
  statusChoice:  DummyStatusChoice,
  genderChoice:  DummyGenderChoice,
  activeOptions: DummyActiveOptions,
): Promise<DummyCreateResult> {
  const passwordHash = await hashPassword(DUMMY_PASSWORD);
  const shared       = await listSharedDummyPhotos(genderChoice === GENDER.MALE ? "male" : "female").catch(() => []); // 공용 사진(개발·운영 같이 씀)
  const photoFiles   = shared.length > 0 ? [] : await loadDummyPhotos(genderChoice);
  const year         = new Date().getFullYear();
  const isActive     = statusChoice === MEMBER_STATUS.ACTIVE;
  const plan         = isActive ? await findPlan(activeOptions.planId) : null;
  const pickPrice    = isActive ? (await getPaymentSettings()).prefPickPrice : 0;
  const result: DummyCreateResult = { created: 0, duplicatePhone: 0, duplicatePhoto: 0 };

  if (isActive && plan === null) {
    throw new Error("선택한 이용권을 찾을 수 없어요.");
  }

  for (let i = 0; i < count; i++) {
    const profile = dummyProfile(genderChoice, year);
    const active  = plan === null ? null : dummyActiveData(plan, activeOptions, pickPrice, profile, year);

    // 임의 번호가 이미 있으면 다른 번호로 몇 번 더 시도한다. 사진 위치가 겹치면 번호를 바꿔도 소용없으니 그 회원은 건너뛴다.
    let reason: "duplicate_phone" | "duplicate_photo" = "duplicate_phone";
    let made   = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      const phone  = `0109${String(int(0, 9_999_999)).padStart(7, "0")}`;
      const linked = pickSharedDummyPhotos(shared);
      const stored = linked !== null ? { ok: true as const, saved: linked } : await storePhotos(phone, pickDummyPhotoGroups(photoFiles));
      if (!stored.ok) {
        throw new Error(stored.message);
      }

      const inserted = await insertDummyMember(phone, passwordHash, statusChoice, profile, active, stored.saved, int(DUMMY_SCORE_MIN, DUMMY_SCORE_MAX));
      if (inserted === "ok") {
        made = true;

        break;
      }

      // 저장한 사진을 지우고(공용 사진은 deletePhotos 가 건너뛴다) 다른 번호로 다시 시도한다.
      await deletePhotos(stored.saved.map((p) => p.fileKey));
      reason = inserted;
      if (inserted === "duplicate_photo") {
        break;
      }
    }

    if (made) {
      result.created++;
    } else if (reason === "duplicate_photo") {
      result.duplicatePhoto++;
    } else {
      result.duplicatePhone++;
    }
  }

  return result;
}
