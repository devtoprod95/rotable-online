import { EDUCATION_OPTIONS, levelLabel } from "@/domain/member-options";
import type { IntroProfile } from "@/server/repositories/introduction";

/** 소개받은 분의 프로필 보기(사진·기본 정보·자기소개·이상형). 소개 카드와 결제가 확인된 "나를 선택한 분"이 같이 쓴다. */
export function IntroProfileView({ profile, year }: { profile: IntroProfile; year: number }) {
  const [main, ...rest] = profile.photoIds;

  return (
    <div className="flex flex-col gap-3">
      {main !== undefined ? (
        <div className="overflow-hidden rounded-2xl bg-brand-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photos/${main}`} alt={`${profile.name}님 사진`} className="aspect-[3/4] w-full object-cover" />
        </div>
      ) : null}
      {rest.length > 0 ? (
        <div className="grid grid-cols-4 gap-2">
          {rest.map((id) => (
            <div key={id} className="overflow-hidden rounded-xl bg-brand-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${id}`} alt={`${profile.name}님 사진`} className="aspect-[3/4] w-full object-cover" />
            </div>
          ))}
        </div>
      ) : null}

      <div>
        <p className="text-lg font-extrabold text-zinc-900">
          {profile.name} <span className="text-sm font-semibold text-zinc-500">{year - profile.birthYear}세 · {profile.height}cm</span>
        </p>
        <p className="text-sm text-zinc-600">{profile.job} · {profile.region} {profile.regionDetail}</p>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {[profile.mbti, profile.isSmoker ? "흡연" : "비흡연", `음주 ${profile.drinkFrequency}`, profile.religion, levelLabel(EDUCATION_OPTIONS, profile.educationLevel), ...profile.hobbies].map((tag) => (
          <span key={tag} className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700">{tag}</span>
        ))}
      </div>

      <div className="rounded-2xl bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700">
        <p className="whitespace-pre-wrap break-words">{profile.intro}</p>
        <p className="mt-3 text-xs font-bold text-zinc-500">이런 사람을 만나고 싶어요</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{profile.idealType}</p>
      </div>
    </div>
  );
}
