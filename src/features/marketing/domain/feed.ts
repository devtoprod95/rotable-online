import { BRIDGE, EASY_POINTS, WORRIES, mannerRules, standardSteps } from "@/features/marketing/domain/brand-story";
import { PRODUCTION_URL } from "@/features/site/domain/site";

/**
 * 홍보 피드: 판매·초대 플랫폼(문토·프립 등)에 올릴 1080×1080 이미지와 글. 오프라인 rotable 의 후기 피드(admin/rotation/feed)를 온라인에 맞춘 것.
 * 오프라인은 행사 한 회의 숫자(참여·매칭)로 만들지만, 온라인은 아직 쌓인 숫자가 적어 서비스 설명(brand-story.ts)을 주제로 만든다.
 * 실적 숫자(현황 주제)는 FEED_STAT_MIN 을 넘은 항목만 쓰고, 하나도 넘지 않으면 그 주제를 잠근다("0쌍 매칭" 같은 그림이 나가지 않게).
 * 문구의 원본은 brand-story.ts 이고 여기서는 고르고 묶기만 한다. 저장하지 않는다(화면에서 고친 뒤 복사·다운로드).
 */

export type FeedTopicKey = "bridge" | "worries" | "standards" | "manners" | "easy" | "stats";

export interface FeedItem {
  icon:  string; // Tabler 아이콘 이름(ti-…)
  title: string;
  body:  string;
  answer?: [string, string, string]; // 걱정과 답(qa 모양)일 때 답을 [앞, 강조, 뒤]로. 강조 부분을 그림에서 눈에 띄게 그린다
}

export interface FeedTopic {
  key:    FeedTopicKey;
  label:  string;        // 주제 버튼 이름
  emoji:  string;        // 글 제목 앞 이모지
  title:  string;        // 이미지·글 제목
  lead:   string;        // 제목 아래 한 줄
  items:  FeedItem[];
  layout: "list" | "qa";  // list = 아이콘 + 제목·설명 줄, qa = 질문·답 말풍선(이런 걱정)
  locked: string | null; // 만들 수 없는 이유. null = 만들 수 있음
}

/** 실적 숫자(저장하지 않고 원본에서 센 값, marketing/server/feed-stats.ts). */
export interface FeedStats {
  activeMembers: number; // 활동 회원(ACTIVE_MEMBER_STATUSES)
  introductions: number; // 운영진이 보낸 소개 수(match_introductions, source=admin)
  mutualPairs:   number; // 서로 매칭 희망이 된 쌍(양쪽 행이 모두 ok)
}

/** 현황 주제에 넣는 최소 숫자. 이보다 작으면 그 숫자는 쓰지 않는다. */
export const FEED_STAT_MIN: FeedStats = {
  activeMembers: 50,
  introductions: 50,
  mutualPairs:   10,
};

export const FEED_TOPIC_PARAM = "topic";

/** 피드 글 끝에 붙이는 해시태그(오프라인 후기 피드와 비슷한 개수). 서비스·방식 → 지역 → 대상 → 감성 순. */
export const FEED_TAGS = [
  "#로테이블", "#로테이블온라인", "#온라인소개팅", "#온라인미팅", "#비대면소개팅", "#소개팅", "#소개팅앱", "#소개팅어플",
  "#로테이션소개팅", "#프리미엄소개팅", "#검증된소개팅", "#직접소개", "#매칭", "#소개팅추천",
  "#서울소개팅", "#경기소개팅", "#인천소개팅", "#강남소개팅", "#수도권소개팅",
  "#직장인소개팅", "#직장인모임", "#2030모임", "#20대", "#30대",
  "#자만추", "#인연", "#설렘", "#연애", "#솔로탈출", "#진지한만남",
];

const STAT_ITEMS: { key: keyof FeedStats; icon: string; title: (n: string) => string; body: string }[] = [
  { key: "activeMembers", icon: "users",       title: (n) => `심사를 거친 회원 ${n}명`,      body: "운영진이 사진과 소개 글을 한 분씩 확인했어요" },
  { key: "introductions", icon: "heart-plus",  title: (n) => `운영진이 보낸 소개 ${n}건`,    body: "선호 조건을 모두 충족하는 분만 골라 소개했어요" },
  { key: "mutualPairs",   icon: "hearts",      title: (n) => `서로 매칭 희망 ${n}쌍`,         body: "두 분 모두 마음이 맞아 다음 단계로 이어졌어요" },
];

function statsTopic(stats: FeedStats): FeedTopic {
  const items = STAT_ITEMS
    .filter((s) => stats[s.key] >= FEED_STAT_MIN[s.key])
    .map((s) => ({ icon: s.icon, title: s.title(stats[s.key].toLocaleString("ko-KR")), body: s.body }));
  const need  = STAT_ITEMS.map((s) => `${s.title(String(FEED_STAT_MIN[s.key]))}`).join(", ");

  return {
    key:    "stats",
    label:  "현황",
    emoji:  "📊",
    title:  "지금 로테이블 온라인은",
    lead:   "운영진이 직접 심사하고, 직접 소개하고 있어요.",
    items,
    layout: "list",
    locked: items.length === 0 ? `아직 보여 줄 만큼 쌓이지 않았어요. 이 중 하나라도 넘으면 열려요: ${need}` : null,
  };
}

/** 주제 목록. 현황은 맨 끝(숫자가 쌓이기 전에는 잠겨 있다). */
export function feedTopics(stats: FeedStats): FeedTopic[] {
  return [
    {
      key:    "bridge",
      label:  "오프라인 → 온라인",
      emoji:  "🍷",
      title:  "오프라인에서 지켜 온 기준 그대로",
      lead:   "로테이션 소개팅을 운영해 온 운영진이 온라인에서도 직접 소개해요.",
      items:  BRIDGE.map((b) => ({ icon: "arrow-right-circle", title: b.offline, body: b.online })),
      layout: "list",
      locked: null,
    },
    {
      key:    "worries",
      label:  "이런 걱정",
      emoji:  "🤔",
      title:  "온라인 소개팅, 이런 걱정 있으셨죠?",
      lead:   "로테이블은 규칙으로 답해요.",
      items:  WORRIES.map((w) => ({ icon: "help-circle", title: w.q, body: w.a.join(""), answer: w.a })),
      layout: "qa",
      locked: null,
    },
    {
      key:    "standards",
      label:  "가입 심사",
      emoji:  "🔍",
      title:  "이렇게 한 분씩 심사해요",
      lead:   "승인된 회원끼리만 소개돼요.",
      items:  standardSteps(false).map((s, i) => ({ icon: `square-rounded-number-${i + 1}`, title: s.title, body: s.body })),
      layout: "list",
      locked: null,
    },
    {
      key:    "manners",
      label:  "매너 규칙",
      emoji:  "🤝",
      title:  "매너는 규칙으로 지켜요",
      lead:   "성실한 회원만 남도록 시스템이 챙겨요.",
      items:  mannerRules(false).map((m) => ({ icon: m.icon, title: m.title, body: m.body })),
      layout: "list",
      locked: null,
    },
    {
      key:    "easy",
      label:  "쉬운 이용",
      emoji:  "📱",
      title:  "쉽고 깔끔하게 만나요",
      lead:   "앱 설치 없이, 버튼 하나로 마음을 표현해요.",
      items:  EASY_POINTS.map((e) => ({ icon: e.icon, title: e.title, body: e.body })),
      layout: "list",
      locked: null,
    },
    statsTopic(stats),
  ];
}

/** 피드 글(플랫폼에 붙여 넣는 글). 이미지와 같은 내용에 안내 주소와 해시태그를 붙인다. */
export function buildFeedText(topic: FeedTopic): string {
  return [
    `${topic.emoji} ${topic.title}`,
    "",
    topic.lead,
    "",
    ...topic.items.flatMap((item) => (topic.layout === "qa" ? [`Q. ${item.title}`, `A. ${item.body}`, ""] : [`✅ ${item.title}`, item.body, ""])),
    "💘 운영진이 직접 소개하는 온라인 소개팅, 로테이블",
    `👉 ${PRODUCTION_URL}`,
    "",
    FEED_TAGS.join(" "),
  ].join("\n");
}
