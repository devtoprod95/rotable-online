"use client";

import { useState, type ReactNode } from "react";
import { GENDER_TONE } from "@/features/member/components/gender-tone";
import { IntroPhotoSwiper } from "@/features/introduction/components/IntroPhotoSwiper";
import { ASSET_OPTIONS, EDUCATION_OPTIONS, GENDER_OPTIONS, INCOME_OPTIONS, PROFILE_TEXT_FIELDS, levelLabel } from "@/features/member/domain/member-options";
import type { IntroProfile } from "@/features/introduction/server/repository";

/** 이 글자 수를 넘는 값은 한 줄 전체를 쓴다. */
const WIDE_LENGTH = 8;

/**
 * 소개받은 분의 프로필 보기. 소개 카드와 결제가 확인된 "나를 선택한 분"이 같이 쓴다.
 * 위: 사진(좌우로 넘김, 이름·나이·키는 사진 위). 아래: 프로필 정보를 이름표(작은 글씨)와 값으로 나눠 격자로 보여 주고,
 * 취미와 소개 세 문항(PROFILE_TEXT_FIELDS: 성격 및 연애관 · 매력포인트 · 만나고 싶은 분, 길면 더 보기)을 따로 묶어 보여 준다. 빈 문항은 숨긴다. 제공에 동의한 항목(consents.ts)만 보여 준다. 휴대폰 번호는 없다.
 */
/** actions 를 주면 사진 바로 아래에 둔다(긴 프로필을 끝까지 내리지 않아도 답할 수 있게). */
export function IntroProfileView({ profile, year, actions }: { profile: IntroProfile; year: number; actions?: ReactNode }) {
  const tone  = GENDER_TONE[profile.gender];
  const age   = year - profile.birthYear;
  // 학력·연봉·자산·자차·자가는 상대가 공개한 항목만 값이 온다(null = 비공개라 항목째 뺀다. profile-visibility.ts).
  const optional: [string, string | null][] = [
    ["학력",   profile.educationLevel === null ? null : levelLabel(EDUCATION_OPTIONS, profile.educationLevel)],
    ["MBTI",   profile.mbti],
    ["종교",   profile.religion],
    ["흡연",   profile.isSmoker ? "흡연" : "비흡연"],
    ["음주",   profile.drinkFrequency],
    ["연봉",   profile.incomeLevel === null ? null : levelLabel(INCOME_OPTIONS, profile.incomeLevel)],
    ["자산",   profile.assetLevel === null ? null : levelLabel(ASSET_OPTIONS, profile.assetLevel)],
    ["자차",   profile.hasCar === null ? null : profile.hasCar ? "있음" : "없음"],
    ["자가",   profile.ownsHome === null ? null : profile.ownsHome ? "있음" : "없음"],
  ];
  const facts: [string, string][] = [
    ["출생",   `${profile.birthYear}년생 (${age}세)`],
    ["키",     `${profile.height}cm`],
    ["직업",   profile.job],
    ["사는 곳", `${profile.region} ${profile.regionDetail}`.trim()],
    ...optional.filter((f): f is [string, string] => f[1] !== null),
  ];
  // 출생은 항상 맨 위 한 줄. 나머지는 짧은 값을 2열로 짝지어 앞에 두고(홀수면 마지막 하나는 한 줄 전체), 글자가 긴 값은 한 줄 전체로 뒤에 둬서 빈 칸이 생기지 않게 한다.
  const [first, ...others] = facts;
  const shorts             = others.filter(([, value]) => value.length <= WIDE_LENGTH);
  const wides              = others.filter(([, value]) => value.length > WIDE_LENGTH);
  const cells              = [
    { label: first[0], value: first[1], full: true },
    ...shorts.map(([label, value], i) => ({ label, value, full: shorts.length % 2 === 1 && i === shorts.length - 1 })),
    ...wides.map(([label, value]) => ({ label, value, full: true })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <IntroPhotoSwiper name={profile.name} photoIds={profile.photoIds}>
        <p className="text-xl font-extrabold drop-shadow">
          {profile.name} <span className="text-sm font-semibold">{profile.birthYear}년생 · {age}세 · {profile.height}cm</span>
          <span className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[11px] font-bold ${tone.chip}`}>{GENDER_OPTIONS.find((g) => g.value === profile.gender)?.label}</span>
        </p>
      </IntroPhotoSwiper>
      {actions}

      <section>
        <h3 className="mb-2 text-xs font-bold text-zinc-500">프로필</h3>
        <dl className="grid grid-cols-2 gap-2">
          {cells.map(({ label, value, full }) => (
            <div key={label} className={`rounded-xl px-3 py-2 ${tone.cell}` + (full ? " col-span-2" : "")}>
              <dt className={`text-[11px] font-semibold ${tone.label}`}>{label}</dt>
              <dd className="break-words text-sm font-bold text-zinc-800">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {profile.hobbies.length > 0 ? (
        <section>
          <h3 className="mb-2 text-xs font-bold text-zinc-500">취미</h3>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {profile.hobbies.map((tag) => (
              <span key={tag} className={`rounded-full px-2.5 py-1 font-semibold ${tone.chip}`}>{tag}</span>
            ))}
          </div>
        </section>
      ) : null}

      {PROFILE_TEXT_FIELDS.filter((field) => profile[field.key] !== "").map((field) => (
        <ProfileText key={field.key} label={field.label} text={profile[field.key]} box={field.key === "idealType" ? tone.box : "bg-zinc-50"} />
      ))}
    </div>
  );
}

/** 소개 문항 하나. 길면 세 줄까지 보여 주고 [더 보기]로 펼친다. */
function ProfileText({ label, text, box }: { label: string; text: string; box: string }) {
  const [more, setMore] = useState(false);
  const long            = text.length > 90 || text.split("\n").length > 3;

  return (
    <section>
      <h3 className="mb-2 text-xs font-bold text-zinc-500">{label}</h3>
      <div className={`rounded-2xl p-4 text-sm leading-relaxed text-zinc-700 ${box}`}>
        <p className={"whitespace-pre-wrap break-words" + (more || !long ? "" : " line-clamp-3")}>{text}</p>
        {long ? (
          <button type="button" onClick={() => setMore((v) => !v)} className="mt-2 text-xs font-bold text-brand-600" aria-expanded={more}>
            {more ? "접기" : "더 보기"}
          </button>
        ) : null}
      </div>
    </section>
  );
}
