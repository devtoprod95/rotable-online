/**
 * 프로필 공개 설정: 학력·연봉·자산 규모·자차·자가는 기본 비공개이고, 회원이 항목마다 소개 상대에게 공개할지 고른다. 단일 저장소.
 * 저장: member_profiles.public_fields(공개한 항목 key 목록. 빈 배열 = 모두 비공개).
 * 공개 여부와 관계없이 운영진은 이 정보를 선호 조건에 맞는 분을 찾는 데 쓴다(관리자 화면에는 항상 보인다).
 * 소개 상대에게 보낼 때는 서버에서 비공개 항목 값을 빼고 보낸다(toIntroProfile). 화면에서 숨기기만 하지 않는다.
 */
export const VISIBILITY_FIELDS = [
  { key: "education", label: "학력" },
  { key: "income",    label: "연봉" },
  { key: "asset",     label: "자산 규모" },
  { key: "car",       label: "자차" },
  { key: "home",      label: "자가" },
] as const;

export type VisibilityKey = (typeof VISIBILITY_FIELDS)[number]["key"];

export const isVisibilityKey = (value: string): value is VisibilityKey => VISIBILITY_FIELDS.some((f) => f.key === value);

/** 입력값에서 공개 항목만 골라 정해진 순서로 돌려준다(중복·모르는 값은 버린다). */
export const normalizeVisibility = (values: readonly string[]): VisibilityKey[] => VISIBILITY_FIELDS.map((f) => f.key).filter((key) => values.includes(key));

/** 가입·공개 설정 화면의 안내. 운영진 사용 안내와 공개·비공개 장단점. */
export const VISIBILITY_GUIDE = {
  adminUse: "공개 여부와 관계없이, 입력한 정보는 운영진이 선호 조건에 맞는 분을 찾아 소개할 때 사용해요. 비공개로 두어도 매칭에는 그대로 반영돼요.",
  public: {
    title: "공개하면",
    pros:  "상대가 나를 더 구체적으로 알고 매칭 희망을 결정할 수 있어요. 같은 가치관을 가진 분과 서로 확신을 갖고 만나기 쉬워요.",
    cons:  "숫자나 조건만으로 먼저 판단될 수 있어요.",
  },
  private: {
    title: "비공개로 두면",
    pros:  "사진·성격·매력포인트 등 나라는 사람을 먼저 보고 판단받을 수 있어요. 민감한 정보를 상대에게 드러내지 않아요.",
    cons:  "상대가 궁금한 점을 바로 확인할 수 없어 매칭 희망을 망설일 수 있어요. 소개 화면에는 그 항목이 보이지 않아요.",
  },
  editable: "공개 여부는 가입 후에도 [내 정보] → [프로필 공개 설정]에서 언제든 바꿀 수 있어요.",
} as const;

/** 내 정보의 공개 설정 화면 주소. */
export const VISIBILITY_PATH = "/me/visibility";
