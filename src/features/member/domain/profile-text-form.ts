/**
 * 소개 세 문항(PROFILE_TEXT_FIELDS) 입력 읽기·확인. 단일 저장소: 가입·재등록 검증과 "소개 글 수정" 화면·API 가 같이 쓴다. 클라이언트에서도 쓸 수 있다.
 */
import { LIMITS, PROFILE_TEXT_FIELDS, type ProfileTextKey } from "@/features/member/domain/member-options";
import { text, type FieldErrors } from "@/features/member/domain/preference-form";

export type ProfileTexts = Record<ProfileTextKey, string>;

/** 소개 글 수정 화면 주소. */
export const PROFILE_TEXTS_PATH = "/me/intro";

/** 세 문항을 읽고, 글자 수가 맞지 않는 문항은 errors 에 담는다. */
export function parseProfileTexts(form: FormData, errors: FieldErrors): ProfileTexts {
  const texts = Object.fromEntries(PROFILE_TEXT_FIELDS.map((f) => [f.key, text(form, f.key)])) as ProfileTexts;
  for (const field of PROFILE_TEXT_FIELDS) {
    if (texts[field.key].length < LIMITS.TEXT_MIN || texts[field.key].length > LIMITS.TEXT_MAX) {
      errors[field.key] = `"${field.label}"을 ${LIMITS.TEXT_MIN}자 이상 입력해 주세요.`;
    }
  }

  return texts;
}
