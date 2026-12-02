import "server-only";
import type { PoolClient } from "pg";
import { getPool } from "@/server/db";
import type { Gender, MemberStatus, PhotoKind } from "@/domain/member-options";
import { CONSENT_VERSION } from "@/domain/consents";
import type { SignupInput } from "@/server/validators/signup";

/**
 * 회원 도메인 저장소. 테이블명(member_*)은 이 파일에서만 선언한다.
 * snake_case(DB) ↔ camelCase(TS) 매핑도 여기서만 한다.
 */

export interface AccountRow {
  id:               number;
  phone:            string;
  passwordHash:     string;
  status:           MemberStatus;
  failedLoginCount: number;
  lockedUntil:      Date | null;
}

export interface SessionMember {
  id:          number;
  name:        string;
  gender:      Gender;
  status:      MemberStatus;
  facePhotoId: number | null; // 헤더 아바타용. 얼굴 사진 중 첫 번째
}

export interface PhotoToSave {
  kind:      PhotoKind;
  sortOrder: number;
  fileKey:   string;
  mime:      string;
  sizeBytes: number;
}

export const LOGIN_FAIL_LIMIT = 5;
export const LOGIN_LOCK_MINUTES = 10;

export async function findAccountByPhone(phone: string): Promise<AccountRow | null> {
  const { rows } = await getPool().query(
    `SELECT id, phone, password_hash, status, failed_login_count, locked_until
       FROM member_accounts WHERE phone = $1`,
    [phone],
  );
  const row = rows[0];

  return row
    ? {
        id:               Number(row.id),
        phone:            row.phone,
        passwordHash:     row.password_hash,
        status:           row.status,
        failedLoginCount: row.failed_login_count,
        lockedUntil:      row.locked_until,
      }
    : null;
}

/** 로그인 실패를 1회 기록한다. 연속 실패가 한도에 닿으면 잠금 시각을 건다. */
export async function recordLoginFailure(id: number): Promise<void> {
  await getPool().query(
    `UPDATE member_accounts
        SET failed_login_count = failed_login_count + 1,
            locked_until       = CASE WHEN failed_login_count + 1 >= $2
                                      THEN now() + make_interval(mins => $3) ELSE locked_until END,
            updated_at         = now()
      WHERE id = $1`,
    [id, LOGIN_FAIL_LIMIT, LOGIN_LOCK_MINUTES],
  );
}

export async function recordLoginSuccess(id: number): Promise<void> {
  await getPool().query(
    `UPDATE member_accounts
        SET failed_login_count = 0, locked_until = NULL, last_login_at = now(), updated_at = now()
      WHERE id = $1`,
    [id],
  );
}

/** 가입: 계정 + 프로필 + 사진을 한 트랜잭션으로 저장한다. 번호가 이미 있으면 false. */
export async function createMember(
  input:        SignupInput,
  passwordHash: string,
  photos:       PhotoToSave[],
): Promise<{ id: number } | "duplicate_phone"> {
  const client: PoolClient = await getPool().connect();

  try {
    await client.query("BEGIN");

    const account = await client.query(
      `INSERT INTO member_accounts (phone, password_hash) VALUES ($1, $2) RETURNING id`,
      [input.phone, passwordHash],
    );
    const memberId = Number(account.rows[0].id);

    // 선호 조건 중 입력하지 않은 값(null)은 컬럼을 빼서 DB 의 DEFAULT(= 제한 없음)가 들어가게 한다.
    // 기본값의 원본은 DB 한 곳이다. 코드에 같은 숫자를 복사하지 않는다.
    const columns: Record<string, unknown> = {
      member_id:          memberId,
      name:               input.name,
      gender:             input.gender,
      birth_year:         input.birthYear,
      height:             input.height,
      job:                input.job,
      region:             input.region,
      region_detail:      input.regionDetail,
      mbti:               input.mbti,
      is_smoker:          input.isSmoker,
      drink_frequency:    input.drinkFrequency,
      religion:           input.religion,
      hobbies:            input.hobbies,
      education_level:    input.educationLevel,
      asset_level:        input.assetLevel,
      income_level:       input.incomeLevel,
      has_car:            input.hasCar,
      owns_home:          input.ownsHome,
      intro:              input.intro,
      ideal_type:         input.idealType,
      pref_regions:       input.prefRegions,
      pref_smoker:        input.prefSmoker,
      pref_religions:     input.prefReligions,
      pref_car_required:  input.prefCarRequired,
      pref_home_required: input.prefHomeRequired,
    };
    const optional: Record<string, number | string | null> = {
      pref_birth_year_min: input.prefBirthYearMin,
      pref_birth_year_max: input.prefBirthYearMax,
      pref_height_min:     input.prefHeightMin,
      pref_height_max:     input.prefHeightMax,
      pref_drink_max:      input.prefDrinkMax,
      pref_education_min:  input.prefEducationMin,
      pref_education_max:  input.prefEducationMax,
      pref_asset_min:      input.prefAssetMin,
      pref_asset_max:      input.prefAssetMax,
      pref_income_min:     input.prefIncomeMin,
      pref_income_max:     input.prefIncomeMax,
    };
    for (const [column, value] of Object.entries(optional)) {
      if (value !== null) {
        columns[column] = value;
      }
    }

    const names = Object.keys(columns);
    await client.query(
      `INSERT INTO member_profiles (${names.join(", ")})
       VALUES (${names.map((_, i) => `$${i + 1}`).join(", ")})`,
      Object.values(columns),
    );

    for (const kind of input.consents) {
      await client.query(
        `INSERT INTO member_consents (member_id, kind, version) VALUES ($1, $2, $3)`,
        [memberId, kind, CONSENT_VERSION],
      );
    }

    for (const photo of photos) {
      await client.query(
        `INSERT INTO member_photos (member_id, kind, sort_order, file_key, mime, size_bytes)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [memberId, photo.kind, photo.sortOrder, photo.fileKey, photo.mime, photo.sizeBytes],
      );
    }

    await client.query("COMMIT");

    return { id: memberId };
  } catch (error) {
    await client.query("ROLLBACK");

    if ((error as { code?: string }).code === "23505") {
      return "duplicate_phone";
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function insertSession(memberId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await getPool().query(
    `INSERT INTO member_sessions (member_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [memberId, tokenHash, expiresAt],
  );
}

export async function findMemberBySessionHash(tokenHash: string): Promise<SessionMember | null> {
  const { rows } = await getPool().query(
    `SELECT a.id, a.status, p.name, p.gender,
            (SELECT ph.id FROM member_photos ph
              WHERE ph.member_id = a.id AND ph.kind = 'face'
              ORDER BY ph.sort_order LIMIT 1) AS face_photo_id
       FROM member_sessions s
       JOIN member_accounts a ON a.id = s.member_id
       JOIN member_profiles p ON p.member_id = a.id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND a.status <> 'suspended'`,
    [tokenHash],
  );
  const row = rows[0];

  return row
    ? {
        id:          Number(row.id),
        name:        row.name,
        gender:      row.gender,
        status:      row.status,
        facePhotoId: row.face_photo_id === null ? null : Number(row.face_photo_id),
      }
    : null;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await getPool().query(`DELETE FROM member_sessions WHERE token_hash = $1`, [tokenHash]);
}

/** 본인 소유 사진만 조회한다. 소유자가 다르면 null. */
export async function findOwnPhoto(
  photoId:  number,
  memberId: number,
): Promise<{ fileKey: string; mime: string } | null> {
  const { rows } = await getPool().query(
    `SELECT file_key, mime FROM member_photos WHERE id = $1 AND member_id = $2`,
    [photoId, memberId],
  );

  return rows[0] ? { fileKey: rows[0].file_key, mime: rows[0].mime } : null;
}

export async function listPhotoIds(memberId: number): Promise<{ id: number; kind: PhotoKind }[]> {
  const { rows } = await getPool().query(
    `SELECT id, kind FROM member_photos WHERE member_id = $1 ORDER BY kind, sort_order`,
    [memberId],
  );

  return rows.map((r) => ({ id: Number(r.id), kind: r.kind }));
}
