/**
 * 회원 프로필·선호 조건의 폼 값(관리자 수정 화면과 서버 검증이 같은 모양을 쓴다). 클라이언트에서도 쓰므로 서버 전용 코드를 넣지 않는다.
 * 선호 조건의 "제한 없음"은 범위 전체 값이다: 출생연도 1900~2100, 키 100~250, 학력·자산·연봉은 선택지 전체.
 */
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
  intro:            string;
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
