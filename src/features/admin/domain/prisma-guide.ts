/**
 * 시스템 > 기술 > Prisma 사용법 화면의 내용. 예시는 실제 테이블(marketing_detail_pages 등)과 이 프로젝트의 규칙으로 쓴다.
 * 예시가 가리키는 실제 코드 위치(where)는 파일을 옮기면 함께 고친다.
 */

export interface PrismaExample {
  title:    string;
  code:     string;
  laravel?: string; // 같은 일을 하는 Eloquent·라라벨 코드 한 줄
  note?:    string;
}

export interface PrismaSection {
  id:       string;
  title:    string;
  lead:     string;
  examples: PrismaExample[];
  where?:   string; // 이 프로젝트에서 실제로 쓰는 곳
}

export const PRISMA_TOC = [
  { id: "basics",   title: "먼저 알아 둘 것" },
  { id: "create",   title: "만들기 (Create)" },
  { id: "read",     title: "읽기 (Read)" },
  { id: "where",    title: "조건 쓰기 (where)" },
  { id: "relation", title: "관계 같이 읽기 (include)" },
  { id: "update",   title: "고치기 (Update)" },
  { id: "delete",   title: "지우기 (Delete)" },
  { id: "tx",       title: "트랜잭션" },
  { id: "raw",      title: "직접 SQL" },
  { id: "joins",    title: "조인과 커스텀 쿼리" },
  { id: "practice", title: "실전 응용" },
  { id: "rules",    title: "이 프로젝트의 규칙" },
] as const;

export const PRISMA_SECTIONS: PrismaSection[] = [
  {
    id:    "basics",
    title: "먼저 알아 둘 것",
    lead:  "Prisma 는 모델 클래스가 없어요. schema.prisma 를 읽어 만든 쿼리 함수를 부르고, 결과는 그냥 데이터(객체)예요.",
    examples: [
      {
        title: "스키마 한 모델 (prisma/schema.prisma)",
        code: `model MarketingDetailPage {
  id        BigInt   @id @default(autoincrement())
  platform  String   @db.VarChar(20)
  title     String   @db.VarChar(100)
  html      String
  adminId   BigInt?  @map("admin_id")          // DB 컬럼 admin_id ↔ 코드 adminId
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @default(now()) @updatedAt @map("updated_at")

  admin AdminAccount? @relation(fields: [adminId], references: [id])

  @@map("marketing_detail_pages")              // 실제 테이블 이름
}`,
        note: "테이블 구조의 원본은 SQL 마이그레이션(db/migrations)이고, 이 파일은 그것을 옮겨 적은 것이에요.",
      },
      {
        title: "부르는 법",
        code: `import { prisma } from "@/shared/server/prisma";

// 모델 이름의 첫 글자를 소문자로: MarketingDetailPage → prisma.marketingDetailPage
const rows = await prisma.marketingDetailPage.findMany();`,
        laravel: "MarketingDetailPage::all()",
        note: "npm install 할 때 prisma generate 가 돌아 src/generated/prisma 에 이 함수와 타입을 만들어요(직접 고치지 않아요).",
      },
    ],
  },
  {
    id:    "create",
    title: "만들기 (Create)",
    lead:  "data 에 넣을 값을 주고, select 로 돌려받을 컬럼을 고르면 돼요. DB 기본값이 있는 컬럼은 빼면 DB 가 채워요.",
    where: "src/features/marketing/server/repository.ts → createDetailPage",
    examples: [
      {
        title: "한 행",
        code: `const row = await prisma.marketingDetailPage.create({
  data:   { platform: "munto", title: "12월판", html: "<div>…</div>", adminId: 3 },
  select: { id: true },     // 생략하면 모든 컬럼을 돌려준다
});

return Number(row.id);      // BIGINT 는 bigint 로 오므로 number 로 바꿔 내보낸다`,
        laravel: "MarketingDetailPage::create([...])->id",
      },
      {
        title: "여러 행",
        code: `const result = await prisma.memberPrefPick.createMany({
  data: keys.map((prefKey) => ({ memberId, prefKey })),
});
result.count;               // 넣은 행 수`,
        laravel: "MemberPrefPick::insert([...])",
      },
      {
        title: "있으면 고치고 없으면 만들기",
        code: `await prisma.adminPushSubscription.upsert({
  where:  { endpoint: sub.endpoint },
  create: { ...data, endpoint: sub.endpoint },
  update: data,
});`,
        laravel: "AdminPushSubscription::updateOrCreate(['endpoint' => ...], [...])",
      },
    ],
  },
  {
    id:    "read",
    title: "읽기 (Read)",
    lead:  "여러 개는 findMany, id·유니크 값으로 하나는 findUnique, 조건으로 첫 하나는 findFirst 예요. 없으면 null 이에요.",
    where: "src/features/marketing/server/repository.ts → listDetailPages, findDetailPage",
    examples: [
      {
        title: "목록",
        code: `const rows = await prisma.marketingDetailPage.findMany({
  where:   { platform: "munto" },
  orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
  select:  { id: true, title: true, updatedAt: true },  // 큰 컬럼(html)은 목록에서 뺀다
  take:    20,                                          // LIMIT
  skip:    0,                                           // OFFSET (쪽 나누기는 clampPage 로 계산)
});`,
        laravel: "->where('platform', 'munto')->orderByDesc('updated_at')->limit(20)->get(['id', 'title'])",
      },
      {
        title: "하나",
        code: `const one   = await prisma.marketingDetailPage.findUnique({ where: { id: 5 } });
const first = await prisma.memberAccount.findFirst({ where: { phone: "01012345678" } });

if (one === null) {
  // 없음 → API 는 404
}`,
        laravel: "MarketingDetailPage::find(5) / ->where(...)->first()",
      },
      {
        title: "개수·합계",
        code: `const total = await prisma.marketingDetailPage.count({ where: { platform: "munto" } });

const sum = await prisma.paymentGrant.aggregate({
  where: { memberId, kind: "match" },
  _sum:  { quantity: true },
});
sum._sum.quantity ?? 0;     // 행이 없으면 null`,
        laravel: "->count() / ->sum('quantity')",
      },
    ],
  },
  {
    id:    "where",
    title: "조건 쓰기 (where)",
    lead:  "컬럼 이름을 키로, 값이나 연산자 객체를 값으로 써요. 여러 키를 적으면 AND 예요.",
    examples: [
      {
        title: "자주 쓰는 연산자",
        code: `where: {
  status:    "active",                                   // =
  title:     { contains: "12월", mode: "insensitive" },  // LIKE '%12월%' (대소문자 무시)
  birthYear: { gte: 1990, lte: 1999 },                   // BETWEEN
  id:        { in: [1, 2, 3] },                          // IN (...)
  NOT:       { status: "withdrawn" },                    // <>
  lockedAt:  null,                                       // IS NULL
  OR:        [{ platform: "munto" }, { platform: "frip" }],
}`,
        laravel: "->where()->whereBetween()->whereIn()->whereNull()->orWhere()",
      },
      {
        title: "관계로 거르기",
        code: `// 프로필 이름에 "김" 이 들어간 회원
await prisma.memberAccount.findMany({
  where: { profile: { is: { name: { contains: "김" } } } },
});`,
        laravel: "->whereHas('profile', fn ($q) => $q->where('name', 'like', '%김%'))",
        note: "조건이 여러 화면에 반복되면 저장소에 함수로 둬요(예: searchTermWhere).",
      },
    ],
  },
  {
    id:    "relation",
    title: "관계 같이 읽기 (include)",
    lead:  "include 에 적은 관계만 결과와 결과 타입에 들어가요. 지연 로딩은 없어서, 안 적은 관계는 아예 없어요.",
    where: "src/features/admin/server/repository/accounts.ts → ADMIN_INCLUDE, toAdmin",
    examples: [
      {
        title: "관계 불러오기",
        code: `const page = await prisma.marketingDetailPage.findUnique({
  where:   { id: 5 },
  include: { admin: { select: { name: true } } },
});
page?.admin?.name;`,
        laravel: "MarketingDetailPage::with('admin:id,name')->find(5)",
      },
      {
        title: "여러 단계 + 정렬",
        code: `// 관리자 → 역할 연결 행(admin_account_roles) → 역할(admin_roles)
const ADMIN_INCLUDE = { roles: { include: { role: true }, orderBy: { roleId: "asc" } } } as const;

const row = await prisma.adminAccount.findUnique({ where: { id }, include: ADMIN_INCLUDE });
row?.roles[0].role.name;`,
        laravel: "->with(['roles' => fn ($q) => $q->orderBy('role_id'), 'roles.role'])",
        note: "as const 가 있어야 role: true 가 boolean 으로 넓어지지 않아요. 중간 테이블을 모델로 두어 한 단계를 더 거쳐요.",
      },
      {
        title: "include 결과의 타입",
        code: `import type { Prisma } from "@/generated/prisma/client";

type AdminRow = Prisma.AdminAccountGetPayload<{ include: typeof ADMIN_INCLUDE }>;

function toAdmin(row: AdminRow) { /* row.roles[].role 까지 자동완성 */ }`,
        note: "실행하는 코드가 아니라 타입 선언이에요. include 를 고치면 타입도 같이 바뀌어 타입체크가 영향받는 곳을 알려 줘요.",
      },
    ],
  },
  {
    id:    "update",
    title: "고치기 (Update)",
    lead:  "where 로 고를 행을, data 로 바꿀 값을 줘요. 이 프로젝트는 없는 행일 때 예외 대신 0건이 되는 updateMany 를 주로 써요.",
    where: "src/features/marketing/server/repository.ts → updateDetailPage",
    examples: [
      {
        title: "한 행 (없으면 false)",
        code: `const result = await prisma.marketingDetailPage.updateMany({
  where: { id: 5 },
  data:  { title: "새 이름" },        // updatedAt 은 @updatedAt 이라 자동으로 바뀐다
});

return result.count > 0;            // false 면 API 가 404 로 응답`,
        laravel: "MarketingDetailPage::where('id', 5)->update([...]) > 0",
        note: "update({ where: { id } }) 는 행이 없으면 예외를 던져요. 꼭 있어야 하는 행일 때만 써요.",
      },
      {
        title: "숫자 올리기",
        code: `await prisma.adminAccount.update({
  where: { id },
  data:  { failedLoginCount: { increment: 1 } },
});`,
        laravel: "->increment('failed_login_count')",
      },
    ],
  },
  {
    id:    "delete",
    title: "지우기 (Delete)",
    lead:  "고치기와 같아요. 없는 행이어도 예외가 나지 않도록 deleteMany 로 지우고 count 를 봐요.",
    where: "src/features/marketing/server/repository.ts → deleteDetailPage",
    examples: [
      {
        title: "한 행",
        code: `const result = await prisma.marketingDetailPage.deleteMany({ where: { id: 5 } });

return result.count > 0;`,
        laravel: "MarketingDetailPage::where('id', 5)->delete() > 0",
      },
    ],
  },
  {
    id:    "tx",
    title: "트랜잭션",
    lead:  "여러 쓰기가 모두 되거나 모두 안 되어야 할 때 써요. 안에서는 prisma 대신 tx 를 써야 같은 트랜잭션이 돼요.",
    where: "src/features/payment/server/repository/grants.ts → grantToMembers",
    examples: [
      {
        title: "묶어서 쓰기",
        code: `await prisma.$transaction(async (tx) => {
  const grant = await tx.paymentGrant.create({ data: { memberId, kind, reason, adminId } });
  await tx.paymentOrder.create({ data: { memberId, kind, grantId: grant.id, amount: 0 } });
});
// 안에서 예외가 나면 둘 다 취소된다`,
        laravel: "DB::transaction(function () { ... })",
        note: "소개 수 계산(computeQuotas)처럼 트랜잭션 안에서도 쓰는 함수는 db 인자로 tx 를 받게 만들어 두었어요.",
      },
    ],
  },
  {
    id:    "raw",
    title: "직접 SQL",
    lead:  "Prisma 로 쓰기 어려운 집계·조인은 $queryRaw 로 SQL 을 써요. 값은 \${} 로 넣으면 자동으로 바인딩돼요.",
    where: "src/features/introduction/server/repository/deadlines.ts",
    examples: [
      {
        title: "조회",
        code: `import { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";

// Raw SQL 에는 스키마(public_online)가 자동으로 붙지 않아 직접 붙인다
const schema = Prisma.raw(\`"\${getSchema()}"\`);

const rows = await prisma.$queryRaw<{ member_id: bigint }[]>\`
  SELECT member_id FROM \${schema}.match_introductions
   WHERE response = \${"ok"} AND created_at > \${since}
\`;`,
        laravel: "DB::select('SELECT ... WHERE response = ?', ['ok'])",
        note: "문자열을 이어 붙여 SQL 을 만들지 않아요(SQL 주입). 테이블·스키마 이름만 Prisma.raw, 값은 항상 ${} 로 넣어요.",
      },
    ],
  },
  {
    id:    "joins",
    title: "조인과 커스텀 쿼리",
    lead:  "Prisma 에는 join() 이 없어요. 스키마에 관계(@relation)가 있으면 where·include 로 쓰면 Prisma 가 알아서 조인해요. 관계가 없거나 집계·서브쿼리가 필요하면 쿼리를 나눠 Map 으로 합치거나 $queryRaw 로 SQL 을 써요.",
    where: "src/features/introduction/server/repository/deadlines.ts (self join), src/features/payment/server/repository/quota.ts (쿼리 나눠 합치기)",
    examples: [
      {
        title: "INNER JOIN: 관계 조건 + include",
        code: `// SELECT i.*, t.*, p.* FROM match_introductions i
//   JOIN member_accounts t  ON t.id = i.target_id
//   JOIN member_profiles p  ON p.member_id = t.id
//  WHERE i.member_id = ? AND t.status = 'active'
const rows = await prisma.matchIntroduction.findMany({
  where:   { memberId, target: { status: "active" } },   // 필수 관계(target)는 바로 조건을 쓴다
  include: { target: { include: { profile: true } } },
});
rows[0].target.profile?.name;`,
        laravel: "->whereHas('target', fn ($q) => $q->where('status', 'active'))->with('target.profile')",
        note: "관계 종류마다 조건 쓰는 법이 달라요. 필수 1:1·N:1 은 바로 { ... }, 선택(?) 관계는 { is: { ... } }, 1:N 은 some·every·none.",
      },
      {
        title: "LEFT JOIN: 선택 관계를 include",
        code: `// LEFT JOIN admin_accounts a ON a.id = d.admin_id  (관리자를 지워 admin_id 가 NULL 이어도 행은 나온다)
const pages = await prisma.marketingDetailPage.findMany({
  include: { admin: { select: { name: true } } },
});
pages.map((p) => p.admin?.name ?? "(삭제된 관리자)");`,
        laravel: "MarketingDetailPage::with('admin:id,name')->get()",
      },
      {
        title: "LEFT JOIN ... WHERE b.id IS NULL (짝이 없는 것만)",
        code: `// 프로필이 없는 계정
await prisma.memberAccount.findMany({ where: { profile: { is: null } } });

// 주문이 하나도 없는 승인 완료 회원
await prisma.memberAccount.findMany({ where: { status: "active", orders: { none: {} } } });

// 모든 소개에 답한 회원(답 안 한 소개가 하나도 없음)
await prisma.memberAccount.findMany({ where: { introductions: { every: { response: { not: "none" } } } } });`,
        laravel: "->doesntHave('profile') / ->doesntHave('orders') / ->whereDoesntHave('introductions', ...)",
      },
      {
        title: "관계가 없을 때: 쿼리를 나눠 Map 으로 합치기",
        code: `// 1) 대상 회원
const members = await prisma.memberAccount.findMany({ where: { status: "active" }, select: { id: true } });
const ids     = members.map((m) => m.id);

// 2) 회원별 마지막 소개 시각을 한 번에(IN). 회원마다 쿼리를 돌리지 않는다(N+1)
const last   = await prisma.matchIntroduction.groupBy({
  by:    ["memberId"],
  where: { memberId: { in: ids } },
  _max:  { createdAt: true },
});
const lastBy = new Map(last.map((r) => [r.memberId, r._max.createdAt]));

// 3) 합치기
const result = members.map((m) => ({ id: Number(m.id), lastIntroAt: lastBy.get(m.id) ?? null }));`,
        laravel: "Model::whereIn('member_id', $ids)->groupBy(...)->get()->keyBy('member_id')",
        note: "Map 의 키는 bigint 그대로 써도 값으로 비교돼요(1n 과 1n 은 같은 키). 소개 수 계산(computeQuotas)이 이 방식이에요.",
      },
      {
        title: "$queryRaw: LEFT JOIN + 집계",
        code: `import { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";

const schema = Prisma.raw(\`"\${getSchema()}"\`);   // Raw SQL 에는 스키마가 자동으로 붙지 않는다

// 승인 완료 회원별 매칭권 지급 횟수와 합계(받은 적 없어도 0 으로 나온다)
const rows = await prisma.$queryRaw<{ id: bigint; name: string; grants: number; tickets: number }[]>\`
  SELECT m.id, p.name,
         COUNT(g.id)::int                  AS grants,
         COALESCE(SUM(g.quantity), 0)::int AS tickets
    FROM \${schema}.member_accounts m
    JOIN \${schema}.member_profiles p     ON p.member_id = m.id
    LEFT JOIN \${schema}.payment_grants g ON g.member_id = m.id AND g.kind = \${"match"}
   WHERE m.status = \${"active"}
   GROUP BY m.id, p.name
   ORDER BY tickets DESC
   LIMIT \${20}
\`;
rows.map((r) => ({ id: Number(r.id), name: r.name, tickets: r.tickets }));`,
        laravel: "DB::select('SELECT ... LEFT JOIN ... GROUP BY ...', [...])",
        note: "COUNT·SUM 은 bigint·numeric 으로 와서 ::int 로 바꿔요. 컬럼 이름은 snake_case 그대로 와요. 결과 타입은 <...> 로 직접 적어요(검사하지 않아요).",
      },
      {
        title: "조건을 조각으로 붙이기 (Prisma.sql · Prisma.empty · Prisma.join)",
        code: `// ids 가 있으면 그 회원만, 없으면 전체
const onlyMembers = ids === null ? Prisma.empty : Prisma.sql\`AND a.member_id IN (\${Prisma.join(ids)})\`;
const sinceDate   = since === null ? Prisma.empty : Prisma.sql\`AND a.created_at >= \${since}\`;

const rows = await prisma.$queryRaw<{ member_id: bigint }[]>\`
  SELECT a.member_id
    FROM \${schema}.match_introductions a
   WHERE a.response = \${"ok"} \${onlyMembers} \${sinceDate}
\`;`,
        laravel: "->when($ids, fn ($q) => $q->whereIn(...))",
        note: "IN 은 Prisma.join(목록) 으로 펼치거나, = ANY(${ids}::bigint[]) 로 배열 하나를 넘겨요(이 프로젝트는 둘 다 써요).",
      },
      {
        title: "같은 테이블끼리 (self join): 서로 매칭 희망",
        code: `// a: 내가 상대에게 OK, b: 상대가 나에게 OK
const rows = await prisma.$queryRaw<{ member_id: bigint; target_id: bigint }[]>\`
  SELECT a.member_id, a.target_id
    FROM \${schema}.match_introductions a
    JOIN \${schema}.match_introductions b
      ON b.member_id = a.target_id AND b.target_id = a.member_id
   WHERE a.response = \${"ok"} AND b.response = \${"ok"}
     AND a.returned_at IS NULL AND b.returned_at IS NULL
\`;`,
        note: "Prisma 의 where 로는 \"같은 테이블의 다른 행과 비교\"를 쓸 수 없어서 SQL 로 써요.",
      },
      {
        title: "여러 행 한 번에 고치기 ($executeRaw)",
        code: `// 바뀐 행 수(number)를 돌려준다
const changed = await prisma.$executeRaw\`
  UPDATE \${schema}.member_accounts
     SET status = \${"suspended"}, suspended_at = now()
   WHERE id IN (\${Prisma.join(ids)}) AND status = \${"active"}
\`;`,
        laravel: "DB::update('UPDATE ...', [...])",
        note: "단순한 조건이면 updateMany 로 충분해요. 다른 테이블 값으로 고치거나(UPDATE ... FROM) DB 함수가 필요할 때만 써요.",
      },
    ],
  },
  {
    id:    "practice",
    title: "실전 응용",
    lead:  "관리자 화면에서 실제로 자주 나오는 상황을 Prisma 로 쓴 예예요.",
    examples: [
      {
        title: "검색·필터를 조건부로 쌓고, 한 쪽 + 전체 수 함께",
        code: `import type { Prisma } from "@/generated/prisma/client";

const and: Prisma.MemberAccountWhereInput[] = [{ profile: { isNot: null } }];

if (status !== null) and.push({ status });
if (gender !== null) and.push({ profile: { is: { gender } } });
if (q !== "") {
  and.push({ OR: [{ phone: { contains: q } }, { profile: { is: { name: { contains: q, mode: "insensitive" } } } }] });
}

const where = { AND: and };
const [total, rows] = await Promise.all([          // 두 쿼리를 동시에
  prisma.memberAccount.count({ where }),
  prisma.memberAccount.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip:    (page - 1) * size,
    take:    size,
    include: { profile: true },
  }),
]);`,
        laravel: "->when($status, ...)->when($q, ...)->paginate($size)",
        note: "where 타입(Prisma.MemberAccountWhereInput)을 적어 두면 조건 키를 틀렸을 때 타입체크가 잡아 줘요. 실제 코드: member/server/repository/admin-list.ts → listMembersForAdmin",
      },
      {
        title: "관계로 조건 걸기: 최근 7일 로그인 + 얼굴 사진 없음 + 매칭권 받은 적 있음",
        code: `const since = new Date(Date.now() - 7 * 86_400_000);

const rows = await prisma.memberAccount.findMany({
  where: {
    status:      "active",
    lastLoginAt: { gte: since },
    photos:      { none: { kind: "face" } },      // 얼굴 사진이 하나도 없는
    grants:      { some: { kind: "match" } },     // 매칭권을 한 번이라도 받은
  },
  select: { id: true, phone: true, profile: { select: { name: true } } },
});`,
        laravel: "->whereDoesntHave('photos', ...)->whereHas('grants', ...)",
      },
      {
        title: "관계 개수 같이 읽기",
        code: `const rows = await prisma.memberAccount.findMany({
  where:  { status: "active" },
  select: {
    id:     true,
    _count: { select: { introductions: true, photos: { where: { kind: "style" } } } },
  },
});
rows[0]._count.introductions;   // 받은 소개 수
rows[0]._count.photos;          // 스타일 사진 수`,
        laravel: "->withCount(['introductions', 'photos' => fn ($q) => $q->where('kind', 'style')])",
      },
      {
        title: "그룹별 집계",
        code: `// 상태별 회원 수
const byStatus = await prisma.memberAccount.groupBy({ by: ["status"], _count: { _all: true } });
// [{ status: "active", _count: { _all: 12 } }, ...]

// 회원별 매칭권 지급 합계 → Map
const sums     = await prisma.paymentGrant.groupBy({
  by:    ["memberId"],
  where: { kind: "match", memberId: { in: ids } },
  _sum:  { quantity: true },
});
const ticketBy = new Map(sums.map((r) => [Number(r.memberId), r._sum.quantity ?? 0]));`,
        laravel: "->select('status', DB::raw('count(*)'))->groupBy('status')->get()",
        note: "실제 코드: countMembersByStatus, getMatchTicketBalances",
      },
      {
        title: "동시에 눌러도 한 번만: 조건부 업데이트",
        code: `// 심사 대기일 때만 승인한다. 두 관리자가 동시에 눌러도 한 명만 count 1 이 된다
const { count } = await prisma.memberAccount.updateMany({
  where: { id, status: "pending" },
  data:  { status: "active", prefPickLimit: limit, approvedAt: new Date() },
});

if (count === 0) {
  return false;     // 이미 처리됐거나 없는 회원 → 화면에 안내
}`,
        laravel: "Model::where('id', $id)->where('status', 'pending')->update([...]) > 0",
        note: "읽고(findUnique) → 확인하고 → 고치는(update) 순서로 쓰면 그 사이에 다른 요청이 끼어들 수 있어요. 조건을 where 에 넣으면 DB 가 한 번에 판정해요. 실제 코드: approveMember",
      },
      {
        title: "중복 막기: 유니크 위반 잡기",
        code: `import { isUniqueViolation, prisma } from "@/shared/server/prisma";

try {
  // match_introductions 는 (member_id, target_id) 가 유니크
  await prisma.matchIntroduction.createMany({ data: targetIds.map((targetId) => ({ memberId, targetId, adminId })) });
} catch (error) {
  if (isUniqueViolation(error)) {
    return "duplicate";     // 이미 소개한 상대가 섞여 있음
  }
  throw error;
}`,
        note: "겹치는 행은 조용히 건너뛰려면 createMany({ data, skipDuplicates: true }) 를 써요. 겹치면 알려야 할 때는 위처럼 잡아요.",
      },
      {
        title: "관계의 최근 N개만",
        code: `const member = await prisma.memberAccount.findUnique({
  where:   { id },
  include: {
    introductions: {
      orderBy: { createdAt: "desc" },
      take:    5,
      include: { target: { select: { profile: { select: { name: true } } } } },
    },
  },
});
member?.introductions.map((i) => i.target.profile?.name);`,
        laravel: "->with(['introductions' => fn ($q) => $q->latest()->limit(5), 'introductions.target.profile'])",
      },
      {
        title: "읽기 → 계산 → 쓰기를 한 트랜잭션에서",
        code: `const result = await prisma.$transaction(async (tx) => {
  const quota = await computeQuota(tx, memberId);         // 트랜잭션 안에서 남은 소개 수를 다시 계산
  if (quota.remaining < targetIds.length) {
    return "no_quota" as const;                           // 아무것도 쓰지 않고 끝
  }

  await tx.matchIntroduction.createMany({ data: targetIds.map((targetId) => ({ memberId, targetId, adminId })) });

  return "ok" as const;
});`,
        note: "남은 수를 화면에서 받은 값으로 믿지 않고, 쓰기 직전에 같은 트랜잭션 안에서 다시 계산해요. 실제 코드: createIntroductions",
      },
    ],
  },
  {
    id:    "rules",
    title: "이 프로젝트의 규칙",
    lead:  "Prisma 를 쓸 때 이 프로젝트에서 지키는 것들이에요.",
    examples: [
      {
        title: "어디서 부르나",
        code: `features/<기능>/server/repository/*.ts   ← prisma 는 여기서만 부른다
app/api/**/route.ts                       ← 저장소 함수를 부른다(readJsonBody 로 본문을 읽고 검증한 뒤)
app/**/page.tsx (서버)                    ← 저장소 함수를 바로 불러 읽는다
features/*/components (클라이언트)        ← prisma 를 import 하지 않는다. adminRequest·request 로 API 를 부른다`,
      },
      {
        title: "스키마를 바꿀 때",
        code: `1. db/migrations 에 SQL 마이그레이션 추가        (원본)
2. prisma/schema.prisma 의 model 을 같은 내용으로 고침
3. npm run prisma -- generate                  (생성 파일 다시 만들기)
4. npm run db:migrate                          (실행은 승인 후)`,
        note: "prisma migrate·db push 는 쓰지 않아요. 컬럼은 기본 NOT NULL + DEFAULT 예요(column-rules).",
      },
      {
        title: "값 바꾸기",
        code: `Number(row.id)            // BIGINT → number (밖으로 내보낼 때 저장소에서 한 번)
BigInt(id)                // number → BIGINT ($queryRaw 의 ::bigint[] 등, 보통은 number 그대로 넣어도 된다)
row.createdAt             // Date 객체. 화면에는 formatDateTime() 으로 보여 준다`,
      },
    ],
  },
];
