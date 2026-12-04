import "server-only";
import { randomBytes, scrypt, timingSafeEqual, type BinaryLike, type ScryptOptions } from "node:crypto";

const KEY_LENGTH = 64;
const PARAMS     = { N: 16384, r: 8, p: 1 } satisfies ScryptOptions;

function derive(password: string, salt: BinaryLike): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, PARAMS, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

/** 형식: scrypt$<salt base64>$<hash base64> */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key  = await derive(password, salt);

  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, keyB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !keyB64) {
    return false;
  }

  const expected = Buffer.from(keyB64, "base64");
  const actual   = await derive(password, Buffer.from(saltB64, "base64"));

  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** 존재하지 않는 번호로 로그인할 때도 같은 시간이 걸리도록 쓰는 더미 해시 비교 */
export async function burnPasswordCheck(password: string): Promise<void> {
  await derive(password, "rotable-online-dummy-salt");
}
