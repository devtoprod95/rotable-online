import type { Gender } from "@/features/member/domain/member-options";

/** 성별 배지. 한눈에 구분되게 진한 바탕에 흰 글씨(남 파랑, 여 분홍). 기호(♂♀)는 모바일에서 줄이 깨져 쓰지 않는다. 회원 목록·상세·소개 이력이 같이 쓴다. */
export function GenderBadge({ gender }: { gender: Gender | null }) {
  if (gender === null) {
    return null;
  }

  const male = gender === "M";

  return (
    <span className={`badge ${male ? "bg-blue" : "bg-pink"} text-white fw-bold text-nowrap`} title={male ? "남성" : "여성"}>
      {male ? "남" : "여"}
    </span>
  );
}
