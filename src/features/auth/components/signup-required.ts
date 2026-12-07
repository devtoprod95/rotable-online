import { PROFILE_TEXT_FIELDS } from "@/features/member/domain/member-options";

/**
 * 가입 폼에서 꼭 채워야 하는 칸과 화면 이름. 비어 있는 칸을 모달로 알려줄 때 이 순서대로 보여준다.
 * (사진·취미·동의처럼 상태로 관리하는 값은 SignupForm 에서 따로 확인한다)
 */
export const REQUIRED_FIELDS: { name: string; label: string }[] = [
  { name: "phone",           label: "휴대폰 번호" },
  { name: "password",        label: "비밀번호" },
  { name: "passwordConfirm", label: "비밀번호 확인" },
  { name: "name",            label: "성함" },
  { name: "gender",          label: "성별" },
  { name: "birthYear",       label: "출생연도" },
  { name: "height",          label: "키" },
  { name: "job",             label: "직업" },
  { name: "region",          label: "거주지(시·도)" },
  { name: "regionDetail",    label: "거주지(구·동)" },
  { name: "mbti",            label: "MBTI" },
  { name: "isSmoker",        label: "흡연" },
  { name: "drinkFrequency",  label: "음주" },
  { name: "religion",        label: "종교" },
  { name: "educationLevel",  label: "학력" },
  { name: "incomeLevel",     label: "연봉" },
  { name: "assetLevel",      label: "자산 규모" },
  { name: "hasCar",          label: "자차" },
  { name: "ownsHome",        label: "자가" },
  ...PROFILE_TEXT_FIELDS.map((f) => ({ name: f.key, label: f.short })),
];

/** 계정 칸. 승인 거절 뒤 다시 등록할 때는 이미 계정이 있어서 묻지 않는다. */
const ACCOUNT_FIELDS = ["phone", "password", "passwordConfirm"];

/** 폼에서 비어 있는 필수 칸의 이름 목록. 라디오는 선택된 값이 없으면 비어 있는 것으로 본다. withAccount=false 면 계정 칸은 건너뛴다. */
export function findEmptyFields(form: HTMLFormElement, withAccount = true): { name: string; label: string }[] {
  const data = new FormData(form);

  return REQUIRED_FIELDS.filter(({ name }) => (withAccount || !ACCOUNT_FIELDS.includes(name)) && String(data.get(name) ?? "").trim() === "");
}
