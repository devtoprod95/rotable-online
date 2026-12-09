/**
 * 회원 프로필·선호 조건의 폼 값(관리자 수정 화면과 서버 검증이 같은 모양을 쓴다). 클라이언트에서도 쓰므로 서버 전용 코드를 넣지 않는다.
 * 선호 조건의 "제한 없음"은 범위 전체 값이다: 출생연도 1900~2100, 키 100~250, 학력·자산·연봉은 선택지 전체.
 */
import { prefSliderRanges, koreanAge } from "@/features/member/domain/member-options";

export interface MemberProfileForm {
  name:             string;
  gender:           string;
  birthYear:        number;
  height:           number;
  job:              string;
  region:           string;
  regionDetail:     string;
  mbti:             string;
  isSmoker:         boolean;
  drinkFrequency:   string;
  religion:         string;
  hobbies:          string[];
  educationLevel:   number;
  assetLevel:       number;
  incomeLevel:      number;
  hasCar:           boolean;
  ownsHome:         boolean;
  personality:      string; // 소개 문항(PROFILE_TEXT_FIELDS)
  charm:            string;
  idealType:        string;
  prefBirthYearMin: number;
  prefBirthYearMax: number;
  prefHeightMin:    number;
  prefHeightMax:    number;
  prefRegions:      string[];
  prefSmoker:       string;
  prefDrinkMax:     string;
  prefReligions:    string[];
  prefEducationMin: number;
  prefEducationMax: number;
  prefAssetMin:     number;
  prefAssetMax:     number;
  prefIncomeMin:    number;
  prefIncomeMax:    number;
  prefCarRequired:  boolean;
  prefHomeRequired: boolean;
}

/** 선호 범위의 "제한 없음" 값(DB 기본값과 같다). */
export const PREF_FULL_RANGE = {
  BIRTH_YEAR: { min: 1900, max: 2100 },
  HEIGHT:     { min: 100,  max: 250 },
} as const;

/** 다시 등록·선호 조건 수정 화면에 미리 채워 넣을 값. 선호 나이는 화면이 나이로 고르므로 서버가 올해 기준으로 바꿔 보낸다. */
export interface ReapplyInitial extends MemberProfileForm {
  publicFields: string[]; // 소개 상대에게 공개한 항목(profile-visibility.ts)
  prefAgeMin: number;
  prefAgeMax: number;
}

/**
 * 저장된 프로필을 폼 초기값으로 바꾼다. 선호 나이는 출생연도 범위로 저장돼 있어 올해 기준 나이로 바꾸고, 범위 전체(제한 없음)는 슬라이더 끝값(prefSliderRanges)이다.
 * year 는 요청이 들어온 뒤에 계산한 올해여야 한다(렌더 중 날짜는 매 요청 달라지는 값이라 Cache Components 에서 오류가 난다).
 */
export function toReapplyInitial(profile: MemberProfileForm & { publicFields?: string[] }, year: number): ReapplyInitial {
  const [ageMin, ageMax] = prefSliderRanges(profile.gender).age; // 상대 성별의 가입 나이에 맞춘 슬라이더 범위
  const clamp            = (n: number): number => Math.min(ageMax, Math.max(ageMin, n));

  return {
    ...profile,
    publicFields: profile.publicFields ?? [],
    prefAgeMin: profile.prefBirthYearMax >= PREF_FULL_RANGE.BIRTH_YEAR.max ? ageMin : clamp(koreanAge(year, profile.prefBirthYearMax)),
    prefAgeMax: profile.prefBirthYearMin <= PREF_FULL_RANGE.BIRTH_YEAR.min ? ageMax : clamp(koreanAge(year, profile.prefBirthYearMin)),
  };
}
