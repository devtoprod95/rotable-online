import type { PickedPhoto } from "@/features/member/components/PhotoPicker";
import { DUMMY_PASSWORD, DUMMY_PHONE } from "@/features/member/domain/dev-dummy";
import {
  DRINK_FREQUENCY_OPTIONS,
  HOBBY_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
} from "@/features/member/domain/member-options";

/** 테스트용 더미 가입 데이터. 로컬(개발 서버)에서만 쓰는 버튼이 호출한다. 운영에서는 화면에 나오지 않는다. */

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const int  = (min: number, max: number): number => min + Math.floor(Math.random() * (max - min + 1));

/** 테스트 계정의 고정 기본 정보. 나머지 항목은 매번 무작위로 채운다. */
const FIXED = {
  name:         "김도한",
  birthYear:    "1995",
  gender:       "M",
  height:       "181",
  job:          "개발자",
  region:       "서울",
  regionDetail: "강동구",
  mbti:         "ISFJ",
} as const;

export interface DummyValues {
  hobbies:       string[];
  prefRegions:   string[];
  prefReligions: string[];
  ageRange:      [number, number];
  heightRange:   [number, number];
}

function setField(form: HTMLFormElement, name: string, value: string) {
  const el = form.elements.namedItem(name);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    el.value = value;
  }
}

function checkRadio(form: HTMLFormElement, name: string, value: string) {
  const radios = form.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${name}"]`);
  radios.forEach((radio) => {
    radio.checked = radio.value === value;
  });
}

/** 비제어 입력(휴대폰·비밀번호·이름 등)을 채우고, 상태로 관리하는 값은 돌려준다. */
export function fillDummyFields(form: HTMLFormElement): DummyValues {
  setField(form, "phone",           DUMMY_PHONE);
  setField(form, "password",        DUMMY_PASSWORD);
  setField(form, "passwordConfirm", DUMMY_PASSWORD);
  setField(form, "name",            FIXED.name);
  setField(form, "birthYear",       FIXED.birthYear);
  setField(form, "height",          FIXED.height);
  setField(form, "job",             FIXED.job);
  setField(form, "region",          FIXED.region);
  setField(form, "regionDetail",    FIXED.regionDetail);
  setField(form, "mbti",            FIXED.mbti);
  setField(form, "drinkFrequency",  pick(DRINK_FREQUENCY_OPTIONS));
  setField(form, "religion",        pick(RELIGION_OPTIONS));
  setField(form, "prefDrinkMax",    "");
  setField(form, "personality",     "테스트 계정입니다. 차분한 편이고, 연애할 때는 서로의 하루를 자주 나누는 것을 좋아해요.");
  setField(form, "charm",           "잘 웃고 이야기를 끝까지 들어주는 편이라는 말을 자주 들어요.");
  setField(form, "idealType",       "대화가 잘 통하고 서로 배려하는, 따뜻한 분을 만나고 싶어요.");
  checkRadio(form, "gender",         FIXED.gender);
  checkRadio(form, "isSmoker",       "no");
  checkRadio(form, "prefSmoker",     "any");
  checkRadio(form, "educationLevel", String(int(2, 4)));
  checkRadio(form, "incomeLevel",    String(int(1, 5)));
  checkRadio(form, "assetLevel",     String(int(1, 5)));
  checkRadio(form, "hasCar",         pick(["yes", "no"]));
  checkRadio(form, "ownsHome",       pick(["yes", "no"]));
  checkRadio(form, "prefCar",        "any");
  checkRadio(form, "prefHome",       "any");

  const age = int(25, 30);

  return {
    hobbies:       [...HOBBY_OPTIONS].sort(() => Math.random() - 0.5).slice(0, 3),
    prefRegions:   [pick(REGION_OPTIONS)],
    prefReligions: [],
    ageRange:      [age - 3, age + 7],
    heightRange:   [150, 190],
  };
}

/** 색 그라데이션 위에 번호를 그린 3:4 JPEG 더미 사진. */
export function makeDummyPhoto(label: string): Promise<PickedPhoto> {
  const canvas  = document.createElement("canvas");
  canvas.width  = 600;
  canvas.height = 800;

  const ctx  = canvas.getContext("2d");
  const hue  = int(300, 350);
  const grad = ctx?.createLinearGradient(0, 0, 600, 800);
  if (!ctx || !grad) {
    return Promise.reject(new Error("canvas 를 쓸 수 없습니다."));
  }

  grad.addColorStop(0, `hsl(${hue} 90% 70%)`);
  grad.addColorStop(1, `hsl(${hue + 20} 90% 55%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 600, 800);
  ctx.fillStyle    = "rgba(255,255,255,0.9)";
  ctx.font         = "bold 72px sans-serif";
  ctx.textAlign    = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 300, 400);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve({ blob, url: URL.createObjectURL(blob) }) : reject(new Error("이미지 생성 실패"))),
      "image/jpeg",
      0.85,
    );
  });
}
