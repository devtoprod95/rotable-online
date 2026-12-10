/* eslint-disable @next/next/no-img-element -- 이미지로 내보낼 그림이라 next/image 대신 원본 img 를 그대로 그린다 */
import { Fragment } from "react";
import { SAMPLE_CONFIRM, SAMPLE_CONTACT, SAMPLE_HOME, SAMPLE_PICKS, SAMPLE_PUSHES, SAMPLE_RECEIVED } from "@/features/marketing/domain/service-screens";
import { GENDER, GENDER_OPTIONS, PROFILE_TEXT_FIELDS, koreanAge, type Gender, type ProfileTextKey } from "@/features/member/domain/member-options";

/** 상세페이지 그림(DetailPageArtwork)의 조각: 섹션 틀, 제목, 예시 프로필. */

export const OFFLINE = "/images/offline";

/**
 * 프로필 미리보기 예시(왼쪽 남자, 오른쪽 여자). 실제 소개 화면(IntroProfileView, /me/preview)과 같은 구성·순서·성별 색으로 그린다:
 * 사진(이름·출생·키·성별을 사진 위에) → 답하기 버튼 → 프로필 격자(출생은 한 줄 전체, 긴 값도 한 줄 전체) → 취미 → 소개 세 문항(만나고 싶은 분은 성별 색 상자).
 * 사진은 실존 인물이 아닌 생성 이미지(storage/dummy-photos 에서 골라 public/images/detail 에 둠)이고, 얼굴은 파일에 모자이크해 두었다. 그림에 "예시 프로필"이라고 밝힌다.
 */
export const SAMPLE_PROFILES: { gender: Gender; photo: string; name: string; birthYear: number; height: number; facts: [string, string][]; hobbies: string[]; texts: Record<ProfileTextKey, string> }[] = [
  {
    gender:    GENDER.MALE,
    photo:     "/images/detail/sample-male-face.jpg",
    name:      "이○○",
    birthYear: 1991,
    height:    178,
    facts:     [["직업", "IT 기업 개발자"], ["사는 곳", "경기 성남시"], ["MBTI", "ISTJ"], ["종교", "무교"], ["흡연", "비흡연"], ["음주", "주 1번"]],
    hobbies:   ["러닝", "요리", "여행"],
    texts:     {
      personality: "차분하고 계획적인 편이에요. 연애할 때는 표현을 아끼지 않고, 다툼이 생기면 그날 대화로 풀려고 해요.",
      charm:       "주말 아침엔 한강을 달려서 체력이 좋아요. 직접 만든 요리를 나눠 먹는 걸 좋아해 요리 실력도 자신 있어요.",
      idealType:   "서로의 하루를 궁금해하고, 작은 일에도 고마움을 표현하는 분을 만나고 싶어요.",
    },
  },
  {
    gender:    GENDER.FEMALE,
    photo:     "/images/detail/sample-female-face.jpg",
    name:      "김○○",
    birthYear: 1994,
    height:    163,
    facts:     [["직업", "초등학교 교사"], ["사는 곳", "서울 마포구"], ["MBTI", "ENFJ"], ["종교", "무교"], ["흡연", "비흡연"], ["음주", "한 달에 1~2번"]],
    hobbies:   ["필라테스", "카페 탐방", "전시 관람"],
    texts:     {
      personality: "아이들과 하루를 보내서인지 잘 웃고 대화하는 걸 좋아해요. 연애할 때는 작은 약속을 지키고, 하루 있었던 일을 나누는 시간을 소중히 여겨요.",
      charm:       "주변에서 '같이 있으면 편하다'는 말을 자주 들어요. 주말에는 필라테스를 하고, 새로 생긴 카페나 전시를 잘 찾아내요.",
      idealType:   "약속을 소중히 여기고, 대화가 편안한 분이면 좋겠어요.",
    },
  },
];

/** 섹션 하나. data-dp-section 이 붙은 요소 경계에서만 이미지를 나눈다. */
export function Section({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section data-dp-section className={"dp-section " + (className ?? "")}>{children}</section>;
}

export function Heading({ eyebrow, title, lead }: { eyebrow: string; title: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <div className="dp-heading">
      <p className="dp-eyebrow">{eyebrow}</p>
      <h2 className="dp-title">{title}</h2>
      {lead ? <p className="dp-lead">{lead}</p> : null}
    </div>
  );
}

/** 이 글자 수를 넘는 값은 한 줄 전체를 쓴다(IntroProfileView 의 WIDE_LENGTH 와 같다). */
const SAMPLE_WIDE_LENGTH = 8;

export function SampleProfile({ profile, year }: { profile: (typeof SAMPLE_PROFILES)[number]; year: number }) {
  const tone   = profile.gender === GENDER.MALE ? "dp-tone-m" : "dp-tone-f";
  const age    = koreanAge(year, profile.birthYear);
  const shorts = profile.facts.filter(([, v]) => v.length <= SAMPLE_WIDE_LENGTH);
  const wides  = profile.facts.filter(([, v]) => v.length > SAMPLE_WIDE_LENGTH);
  const cells  = [
    { label: "출생", value: `${profile.birthYear}년생 (${age}세)`, full: true },
    ...shorts.map(([label, value], i) => ({ label, value, full: shorts.length % 2 === 1 && i === shorts.length - 1 })),
    ...wides.map(([label, value]) => ({ label, value, full: true })),
  ];

  return (
    <div className={`dp-phone ${tone}`}>
      <div className="dp-phone-notch" />
      <div className="dp-profile-body">
        <div className="dp-profile-photo">
          <img src={profile.photo} alt="" />
          <div className="dp-profile-over">
            <b>{profile.name}</b> <span>{profile.birthYear}년생 · {age}세 · {profile.height}cm</span>
            <i className="dp-profile-gender">{GENDER_OPTIONS.find((o) => o.value === profile.gender)?.label}</i>
          </div>
          <div className="dp-profile-dots"><span className="on" /><span /><span /></div>
        </div>
        <div className="dp-profile-actions"><span>패스</span><span className="dp-profile-ok">매칭 희망</span></div>
        <p className="dp-profile-label">프로필</p>
        <div className="dp-profile-grid">
          {cells.map((c) => (
            <div key={c.label} className={c.full ? "full" : ""}><span>{c.label}</span><b>{c.value}</b></div>
          ))}
        </div>
        <p className="dp-profile-label">취미</p>
        <div className="dp-profile-tags">{profile.hobbies.map((h) => <span key={h}>{h}</span>)}</div>
        {/* 소개 세 문항은 실제 소개 화면과 같은 이름·순서(PROFILE_TEXT_FIELDS) */}
        {PROFILE_TEXT_FIELDS.map((field) => (
          <Fragment key={field.key}>
            <p className="dp-profile-label">{field.label}</p>
            <p className={"dp-profile-text" + (field.key === "idealType" ? " dp-profile-ideal" : "")}>{profile.texts[field.key]}</p>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * 실제 서비스 화면 예시(폰 틀). 데이터·문구는 service-screens.ts 한 곳에서 읽고(메인 화면 ServiceScreens 와 같다), 구성은 실제 화면과 같다.
 * 상세페이지 그림은 관리자 CSS(dp-*)로 그려서 Tailwind 를 쓰지 않는다.
 */
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="dp-phone dp-tone-f">
      <div className="dp-phone-notch" />
      <div className="dp-profile-body dp-screen">{children}</div>
    </div>
  );
}

function Push({ title, body }: { title: string; body: string }) {
  return (
    <div className="dp-screen-push">
      <img src="/rotable-logo.png" alt="" width={44} height={44} />
      <div><b>{title}</b><span>{body}</span></div>
    </div>
  );
}

export function SamplePushPhone() {
  return (
    <Phone>
      <p className="dp-screen-title">알림</p>
      {SAMPLE_PUSHES.map((m) => <Push key={m.title} title={m.title} body={m.body} />)}
    </Phone>
  );
}

export function SamplePickPhone() {
  const chosen = SAMPLE_PICKS.filter((p) => p.on).length;

  return (
    <Phone>
      <p className="dp-screen-title">2. 선호 조건 고르기</p>
      <p className="dp-screen-desc">정한 조건 중에서 꼭 지켜야 할 조건을 골라 저장해요. 운영진은 이 조건에 맞는 분만 소개해요.</p>
      <p className="dp-screen-count">최대 {SAMPLE_PICKS.length}개 중 {chosen}개 골랐어요 · 0개로 저장해도 돼요</p>
      <ul className="dp-screen-picks">
        {SAMPLE_PICKS.map((p) => (
          <li key={p.label} className={p.on ? "on" : ""}>
            <span className="dp-screen-check">✓</span>
            <span><b>{p.label}</b><em>{p.value}</em></span>
          </li>
        ))}
      </ul>
      <p className="dp-screen-btn">저장</p>
    </Phone>
  );
}

export function SampleHomePhone() {
  return (
    <Phone>
      <div className="dp-screen-mutual">
        <p>💞 {SAMPLE_HOME.mutualLabel} <b>{SAMPLE_HOME.mutual.length}</b></p>
        {SAMPLE_HOME.mutual.map((m) => <div key={m.name}><span>{m.name}</span><em>{m.status}</em></div>)}
      </div>
      <div className="dp-screen-tiles">
        {SAMPLE_HOME.tiles.map((t) => (
          <div key={t.title}>
            {t.isNew ? <i>N</i> : null}
            <span>{t.icon}</span>
            <b className={t.count > 0 ? "" : "zero"}>{t.count}</b>
            <em>{t.title}</em>
          </div>
        ))}
      </div>
    </Phone>
  );
}

export function SampleReceivedPhone() {
  const r = SAMPLE_RECEIVED;

  return (
    <Phone>
      <div className="dp-screen-tabs">
        {r.tabs.map((t, i) => <div key={t.label} className={i === r.active ? "on" : ""}><span>{t.label}</span><em>{t.count}명</em></div>)}
      </div>
      <div className="dp-screen-photo dp-tone-m">
        <img src={r.photo} alt="" />
        <div><b>{r.name}</b><span>{r.info}</span><span>{r.place}</span></div>
      </div>
      <div className="dp-profile-actions"><span>{r.pass}</span><span className="dp-profile-ok">{r.ok}</span></div>
    </Phone>
  );
}

export function SampleConfirmPhone() {
  const c = SAMPLE_CONFIRM;

  return (
    <Phone>
      <div className="dp-screen-dim">
        <div className="dp-screen-modal">
          <span>💗</span>
          <b>{c.title}</b>
          <p>{c.message}</p>
          <div className="dp-profile-actions"><span>{c.cancel}</span><span className="dp-profile-ok">{c.confirm}</span></div>
        </div>
      </div>
    </Phone>
  );
}

export function SampleContactPhone() {
  const c = SAMPLE_CONTACT;

  return (
    <Phone>
      <Push title={c.push.title} body={c.push.body} />
      <p className="dp-screen-title">{c.title}</p>
      <div className="dp-screen-person">
        <img src={c.photo} alt="" />
        <div><b>{c.name}</b><span>{c.info}</span></div>
      </div>
      <div className="dp-screen-contact">
        <p>{c.notice}</p>
        <b>{c.phone}</b>
        <span>{c.copy}</span>
        <em>{c.terms}</em>
      </div>
    </Phone>
  );
}
