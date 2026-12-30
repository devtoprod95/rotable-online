import type { Metadata } from "next";
import { Fragment, Suspense, type ReactNode } from "react";
import { AdminPage, TableSkeleton } from "@/shared/components/admin/ui";
import { MobileToc } from "@/shared/components/admin/MobileToc";
import { INTRO_INTERVAL_HOURS, MAX_INTRODUCE, NO_REPLY_DAYS, PREF_SAVE_DAYS, SUSPEND_REASON_NO_REPLY } from "@/features/introduction/domain/introduction-rules";
import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_POLICY, MUTUAL_VISIBLE_DAYS, SUSPEND_REASON_MATCH_UNPAID } from "@/features/payment/domain/match-ticket";
import { AUTO_SUSPEND_HINT, PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PURCHASE_REASONS, PAY_METHODS, PAY_METHOD_LABEL, INTRO_RETURN_LABEL, OPEN_EVENT, formatPrice } from "@/features/payment/domain/payment";
import { getOpenEventItems } from "@/features/marketing/server/repository";
import { PUSH_MESSAGE } from "@/features/push/domain/push";
import { LOG_KEEP_DAYS, SYSTEM_JOBS } from "@/features/system/domain/system";
import { getSuspensionPolicy } from "@/features/system/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "운영 정책 안내" };

/**
 * 운영 정책 안내(모든 관리자). 관리자가 "지금 무엇을 해야 하나", "이 회원은 왜 이렇게 됐나"를 빨리 찾도록,
 * 핵심 숫자 → 할 일 → 흐름 → 기한·정지 → 정지·탈퇴 처리 → 계산 → 배치·알림 순서로 둔다. 목차로 바로 이동한다(PC 오른쪽 고정, 모바일 위쪽 가로 목차).
 * 숫자·문구는 코드의 원본(각 기능의 domain 폴더)을 그대로 읽으므로 규칙을 바꾸면 이 화면도 함께 바뀐다. 자세한 설명은 docs/product/suspend-withdraw.md.
 */
const TOC = [
  { id: "key",     icon: "bolt",                 title: "핵심 숫자" },
  { id: "todo",    icon: "checklist",            title: "운영진이 할 일" },
  { id: "flow",    icon: "route",                title: "회원 흐름" },
  { id: "deadline", icon: "clock",               title: "기한과 정지" },
  { id: "close",   icon: "user-x",               title: "정지·탈퇴하면" },
  { id: "pay",     icon: "credit-card",          title: "구매·지급" },
  { id: "calc",    icon: "calculator",           title: "숫자 계산 규칙" },
  { id: "jobs",    icon: "calendar-time",        title: "예약 작업" },
  { id: "push",    icon: "bell",                 title: "회원 알림" },
] as const;

/** 정지·탈퇴된 회원 X 와 다른 회원 O 사이의 처리(docs/product/suspend-withdraw.md 2절). admin 이 null 이면 운영진이 할 일 없음. */
const X_O_ROWS: { situation: string; auto: string; admin: string | null }[] = [
  { situation: "O가 X를 소개받고 아직 답 안 함",       auto: "O 소개 수 +1, 목록에서 사라짐",   admin: null },
  { situation: "O가 X에게 매칭 희망(서로 아님)",        auto: "O 소개 수 +1, 목록에서 사라짐",   admin: null },
  { situation: "X가 O를 소개받고 아직 답 안 함",       auto: "X 소개 수 +1",                    admin: null },
  { situation: "X가 O에게 매칭 희망(서로 아님)",        auto: "O 화면에서 사라짐 → O는 정지 안 됨", admin: null },
  { situation: "서로 매칭 희망, O 매칭권 없음",         auto: "O 제한 풀림, 카드 숨김",           admin: null },
  { situation: "서로 매칭 희망, O 매칭권 있음",         auto: "O 매칭권 자동 반환(보유 +1)",      admin: null },
];

export default function PolicyPage() {
  // 로그인 확인(쿠키)은 요청 때만 할 수 있으므로 Suspense 안에서 한다(Cache Components: 밖에서 하면 빌드가 막힌다).
  return (
    <AdminPage title="운영 정책 안내" breadcrumb={[{ label: "운영" }, { label: "운영 정책 안내" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <PolicyBody />
      </Suspense>
    </AdminPage>
  );
}

async function PolicyBody() {
  await requireAdminPage(null);
  const [eventItems, policy] = await Promise.all([getOpenEventItems(), getSuspensionPolicy()]);

  return (
    <>
      {/* 모바일: 위쪽에 붙는 접이식 목차 */}
      <MobileToc items={TOC} />

      <div className="row g-4">
        {/* PC: 오른쪽에 고정된 목차(본문 뒤에 두되 order 로 오른쪽에 놓는다) */}
        <div className="col-lg-3 d-none d-lg-block order-lg-2">
          <nav className="adm-policy-toc card" aria-label="목차">
            <div className="card-body p-2">
              <div className="text-secondary small fw-bold px-2 pt-1 pb-2">목차</div>
              {TOC.map((item, i) => (
                <a key={item.id} href={`#${item.id}`} className="adm-policy-toc-link">
                  <span className="adm-policy-toc-no">{i + 1}</span>
                  {item.title}
                </a>
              ))}
            </div>
          </nav>
        </div>

        <div className="col-12 col-lg-9 d-flex flex-column gap-4 order-lg-1">
          <p className="text-secondary mb-0">
            <i className="ti ti-info-circle me-1" aria-hidden="true" />
            숫자와 문구는 실제 동작하는 코드에서 그대로 읽어 와요. 규칙을 바꾸면 이 화면도 함께 바뀌어요.
          </p>

          <Part id="key" no={1} title="핵심 숫자" lead="이것만 기억해도 대부분의 상황이 설명돼요.">
            <div className="row g-2">
              <Key value={`${NO_REPLY_DAYS}일`}              label="답하기·매칭권 구매 기한"         note="받은 소개·나를 선택한 분에 답하기, 서로 매칭 희망 후 매칭권. 넘기면 정지" tone="red" />
              <Key value={`${MUTUAL_VISIBLE_DAYS}일`}         label="연락처 공개 후 보이는 기간"       note="지나면 숨김" tone="azure" />
              <Key value={`${MAX_INTRODUCE}명`}               label="한 번에 소개할 수 있는 인원"       note={`자동 소개는 회원마다 ${INTRO_INTERVAL_HOURS / 24}일 간격`} tone="green" />
              <Key value={`${PREF_PICK_LIMIT.DEFAULT}개`}     label="선호 조건 기본 개수"               note={`회원마다 바꿀 수 있어요(최대 ${PREF_PICK_LIMIT.MAX}개)`} tone="purple" />
            </div>
          </Part>

          <Part id="todo" no={2} title="운영진이 할 일" lead="자동으로 처리되지 않아 사람이 직접 해야 하는 일이에요.">
            <div className="d-flex flex-column gap-2">
              <Todo icon="user-check"     title="가입 심사"          where="회원 관리 → 심사 대기 회원"           body={`문토 신청자는 남녀 모두 오픈 이벤트 상품 하나를 무료로 지급하고, 여성 회원에게는 여기에 더해 매칭권 ${OPEN_EVENT.femaleMatchTickets}장도 무료로 지급해요(명목 ‘${OPEN_EVENT.reason}’, 문토 상세페이지에 약속한 혜택). 승인하면서 필요하면 소개권·매칭권을 함께 지급해요. 선호 조건을 따로 결제받으면 지급 → 선호 조건에서 추가 개수와 받은 금액을 넣어요.`} />
              <Todo icon="brand-kakao-talk" title="구매 확인 → 지급" where="카카오톡 오픈채팅 → 회원 상세 → 지급" body={`회원이 남긴 입금자명·상품(프립은 리뷰 인증)을 확인하고, 받은 금액과 결제수단(${PAY_METHODS.map((method) => PAY_METHOD_LABEL[method]).join("·")})을 넣어 지급해요. 이 금액이 매출 화면에 합산되고, 지급해야 주문 내역이 생겨요.`} />
              <Todo icon="heart-handshake" title="소개하기"          where="회원 목록 → 소개하기"                body="회원이 결제 후 선호 조건 화면에서 선호 조건을 저장해야 소개할 수 있어요(0개 저장도 가능). 저장 전에는 목록에 ‘선호 조건 저장 전’으로 보여요. 한 번에 지금 소개권의 남은 소개 수까지만 돼요." />
              <Todo icon="robot" title="자동 소개(참고)" where="서버 → 예약 작업 → 자동 소개" tone="blue" body={`소개가 필요한 회원(회원 목록의 ‘소개 필요’)에게 매일 9~21시 매시 5분에 시스템 추천(선호 조건을 모두 충족한 분)을 최대 ${MAX_INTRODUCE}명까지 자동으로 소개해요. 마지막 소개 후 ${INTRO_INTERVAL_HOURS / 24}일이 지나야 하고, 답하지 않은 받은 소개가 남았거나 추천할 분이 없거나 매칭권 미구매로 묶인 회원은 건너뛰어요. 후보가 모자라면 있는 만큼만 소개해요. 소개하면 회원에게 푸시가 가고, 운영진 텔레그램에 소개 정보(누구에게 누구를 소개했는지)가 와요. 운영진은 자동 소개와 별개로 직접 더 소개할 수도 있어요.`} />
              <Todo icon="receipt-refund" title="매칭권 환불"        where="환불 · 반환 메뉴"                     body="회원이 환불을 요청했을 때만. 환불은 구매일로부터 30일 이내, 서비스 제공 전에만 돼요(환불 규정). 상대가 사지 않아 연결되지 못한 매칭권은 환불이 아니라 자동으로 되돌려줘요." />
              <Todo icon="lock-open"      title="정지 풀기(주의)"   where="회원 목록 → 상태 변경 → 승인 완료"   body="매칭권 미구매로 정지된 회원은 먼저 매칭권을 지급한 뒤 풀어야 해요. 매칭권 없이 풀면 다음 정각에 다시 정지돼요." tone="orange" />
            </div>
          </Part>

          <Part id="flow" no={3} title="회원 흐름" lead="가입부터 연락처 공개까지 이 순서로 진행돼요.">
            <Flow
              steps={[
                { icon: "user-plus",       title: "가입",            note: "프로필·사진 등록" },
                { icon: "user-check",      title: "운영진 승인",     note: "선호 조건 기본 1개" },
                { icon: "gift",            title: "소개권 지급",     note: "구매 확인 후" },
                { icon: "list-check",      title: "선호 조건 고르기", note: "소개권 개수만큼" },
                { icon: "heart-handshake", title: "운영진 소개",     note: `최대 ${MAX_INTRODUCE}명` },
                { icon: "heart",           title: "매칭 희망",       note: `${NO_REPLY_DAYS}일 안에 답` },
                { icon: "hearts",          title: "서로 매칭 희망",  note: `${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권` },
                { icon: "phone",           title: "연락처 공개",     note: "두 분 모두 매칭권" },
              ]}
            />
          </Part>

          <Part id="deadline" no={4} title="기한과 정지" lead="서버 대시보드의 현재 정지 설정을 반영해요. 자동 정지가 꺼진 항목은 정지 예정 안내와 기한 전 알림에서 제외해요.">
            <div className="d-flex flex-column gap-3">
              <Deadline label="받은 소개에 답하기"              days={NO_REPLY_DAYS}              result={policy.noReply ? "정지" : "자동 패스"} danger={policy.noReply} />
              <Deadline label="나를 선택한 분에게 답하기"       days={NO_REPLY_DAYS}              result={policy.noReply ? "정지 · 보낸 쪽 소개 수 +1" : "자동 패스 · 보낸 쪽 소개 수 +1"} danger={policy.noReply} />
              <Deadline label="서로 매칭 희망 후 매칭권 구매"   days={MATCH_TICKET_DEADLINE_DAYS} result={policy.unpaid ? "정지" : "연결 종료 · 상대 매칭권 반환"} danger={policy.unpaid} />
              <Deadline label="소개권 지급 후 선호 조건 저장"   days={PREF_SAVE_DAYS}             result={policy.pref ? "정지" : "정지 없음"} danger={policy.pref} />
              <Deadline label="내가 선택한 분 목록에 보임"     days={NO_REPLY_DAYS}              result="목록에서 숨김" />
              <Deadline label="연락처 공개 후 탭에 보임"       days={MUTUAL_VISIBLE_DAYS}        result="탭에서 숨김" />
            </div>
            <Callout icon="info-circle">매칭권 미구매로 묶인 회원은 답할 수 없으니 무응답으로는 정지하지 않아요. 매칭권 기한만 봐요.</Callout>
            <Callout icon="shield-check">회원 상세에서 자동 정지 면제를 적용할 수 있어요. {AUTO_SUSPEND_HINT}</Callout>
            <h4 className="mt-4 mb-2">회원에게 보이는 정지 사유</h4>
            <div className="d-flex flex-column gap-2">
              <Reason title="무응답" text={SUSPEND_REASON_NO_REPLY} />
              <Reason title="매칭권 미구매" text={SUSPEND_REASON_MATCH_UNPAID} />
              <Reason title="운영진 정지" text="운영진이 상태 변경에서 입력한 사유" />
            </div>
            <div className="text-secondary small mt-2">정지되면 “이용이 정지되었어요” 푸시가 가고, 로그인하면 사유·정지 시각이 보여요. 회원은 그 화면에서 직접 탈퇴할 수 있어요.</div>
          </Part>

          <Part id="close" no={5} title="정지·탈퇴하면" lead="그 회원과 다른 회원 사이에 끝나지 않은 소개를 자동으로 정리해요. 매칭권도 자동으로 돌려줘서 운영진이 할 일은 없어요.">
            <div className="adm-policy-diagram">
              <Step tone="red" icon="user-x">회원 X 정지 또는 탈퇴</Step>
              <Arrow />
              <Step tone="orange" icon="arrows-exchange">X와 다른 회원 사이 <b>끝나지 않은 소개를 모두 반환</b></Step>
              <Arrow />
              <div className="row g-2">
                <div className="col-12 col-sm-6"><Step tone="green" icon="plus">상대 소개 수 <b>+1</b>, 주문 내역에 기록</Step></div>
                <div className="col-12 col-sm-6"><Step tone="azure" icon="eye-off">목록·무응답 판정에서 <b>빠짐</b></Step></div>
              </div>
            </div>

            <h4 className="mt-4 mb-2">상황별로 보면</h4>
            <div className="d-flex flex-column gap-2">
              {X_O_ROWS.map((row) => (
                <div key={row.situation} className={`adm-policy-case${row.admin ? " is-admin" : ""}`}>
                  <div className="fw-bold">{row.situation}</div>
                  <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                    <span className="badge bg-green-lt">자동</span>
                    <span>{row.auto}</span>
                  </div>
                  {row.admin ? (
                    <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                      <span className="badge bg-red text-white">운영진</span>
                      <b className="text-danger">{row.admin}</b>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            <Callout icon="info-circle">
              반환 사유는 {Object.values(INTRO_RETURN_LABEL).join(" · ")} 세 가지예요. 정지를 풀어도 반환된 소개는 되살리지 않아요. 탈퇴는 여기에 더해 프로필·사진을 지우고, 다른 회원 화면에는 “탈퇴 회원”으로 보여요. 주문·지급 기록은 남고, 이름·휴대폰 번호는 탈퇴 회원 메뉴(최고관리자)에 5년 동안 따로 보관해요.
            </Callout>
          </Part>

          <Part id="pay" no={6} title="구매·지급" lead="서비스는 결제를 받지 않아요. 회원은 안내만 받고, 운영진이 확인해서 지급해요.">
            <Flow
              steps={[
                { icon: "building-bank",    title: "회원 구매",      note: "프립 또는 계좌이체" },
                { icon: "brand-kakao-talk", title: "오픈채팅에 남김", note: "입금자명·상품 / 리뷰 인증" },
                { icon: "gift",             title: "운영진 지급",    note: "회원 상세 → 지급" },
                { icon: "receipt",          title: "주문 내역 생김", note: "회원·관리자 모두" },
              ]}
            />
            <div className="text-secondary small mt-3">지급 명목: {PURCHASE_REASONS.join(" · ")} · 직접 입력. 잘못 지급한 매칭권·선호 조건은 회원 목록의 [상품 반환]에서 회수하고, 소개권은 반환해요.</div>
            <div className="alert alert-info mt-3 mb-0">
              <b>{OPEN_EVENT.title}</b> ({OPEN_EVENT.period}): 랜딩에 아래 상품 중 택1로 안내 중이에요. 자동 지급은 없어요.
              <ul className="my-1">
                {eventItems.map((item, index) => <li key={item.name}>{index + 1}. {item.name} {formatPrice(item.price)} → {item.grant} 지급</li>)}
              </ul>
              신청을 확인하면 무료 상품은 받은 금액을 0원으로 두고, 승인할 때 &ldquo;함께 지급&rdquo;(또는 회원 상세 → 지급)에서 명목 &ldquo;{OPEN_EVENT.reason}&rdquo;으로 넣어 주세요.
              평생소개권은 한 계정에 한 번만 지급되고(이미 받은 회원은 건너뜀), 재가입한 계정은 다시 받을 수 있어요.
            </div>
            <h4 className="mt-4 mb-2">매칭권 구매 전 회원에게 보이는 안내</h4>
            <ul className="mb-0">
              {MATCH_TICKET_POLICY.map((text) => <li key={text}>{text}</li>)}
            </ul>
          </Part>

          <Part id="calc" no={7} title="숫자 계산 규칙" lead="숫자는 저장하지 않고 그때그때 계산해요. 그래서 화면마다 숫자가 같아요.">
            <div className="row g-2">
              <Rule title="남은 소개 수"     body="받은 소개권의 소개 수 합 − 소개받은 수(반환된 소개는 빼고 셈). 평생소개권이 있으면 무제한" />
              <Rule title="소개권 사용 순서" body="소개 수가 정해진 소개권부터 먼저 받은 순으로 쓰고, 다 쓰면 평생소개권으로 이어서 소개해요." />
              <Rule title="선호 조건 개수"   body={`회원이 가진 개수(기본 ${PREF_PICK_LIMIT.DEFAULT}개, 최대 ${PREF_PICK_LIMIT.MAX}개). 소개권과 관계없이 계속 써요. 따로 결제받으면 지급 → 선호 조건에서 추가 개수와 받은 금액을 넣어요. 개수가 늘면 회원이 새 개수 안에서 다시 골라 저장해야 해요.`} />
              <Rule title="보유 매칭권"      body="지급한 장수 − 쓴 장수. 서로 매칭 희망이 되면 오래된 순으로 자동으로 써요. 상대가 기한 안에 사지 않거나 정지·탈퇴하면 쓴 1장이 자동으로 되돌아와요(환불이 아니라 되돌림)." />
              <Rule title="연락처 공개"      body="두 분 모두 매칭권이 확인됐을 때 공개돼요." />
            </div>
          </Part>

          <Part id="jobs" no={8} title="예약 작업" lead={`서버 대시보드에서 작업별로 자동 실행을 켜거나 끄고 실행 결과를 확인할 수 있어요. 실행 기록은 ${LOG_KEEP_DAYS}일 보관해요.`}>
            <div className="d-flex flex-column gap-2">
              {SYSTEM_JOBS.map((job) => (
                <div key={job.key} className="adm-policy-case">
                  <div className="d-flex flex-wrap justify-content-between gap-2">
                    <span className="fw-bold">{job.label}</span>
                    <span className="badge bg-blue-lt">{job.when}</span>
                  </div>
                  <div className="mt-1">{job.description}</div>
                </div>
              ))}
            </div>
          </Part>

          <Part id="push" no={9} title="회원 알림" lead="회원이 알림을 켜 둔 기기로 가요. 누르면 적힌 화면으로 이동해요.">
            <div className="row g-2">
              {Object.entries(PUSH_MESSAGE).map(([kind, message]) => (
                <div key={kind} className="col-12 col-md-6">
                  <div className="adm-policy-case h-100">
                    <div className="fw-bold">{message.title}</div>
                    <div className="text-secondary small">{message.body}</div>
                    <div className="small mt-1 text-secondary"><i className="ti ti-arrow-right me-1" aria-hidden="true" />{message.url}</div>
                  </div>
                </div>
              ))}
            </div>
          </Part>

          <a href="#key" className="btn btn-outline-secondary align-self-center">
            <i className="ti ti-arrow-up me-1" aria-hidden="true" />목차·맨 위로
          </a>
        </div>
      </div>
    </>
  );
}

/** 목차로 이동하는 한 절. 번호·제목·한 줄 요약을 크게 두고 그 아래 내용을 둔다. */
function Part({ id, no, title, lead, children }: { id: string; no: number; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} className="card adm-policy-part">
      <div className="card-body">
        <h2 className="adm-policy-title">
          <span className="adm-policy-no">{no}</span>
          {title}
        </h2>
        <p className="adm-policy-lead">{lead}</p>
        {children}
      </div>
    </section>
  );
}

function Key({ value, label, note, tone }: { value: string; label: string; note: string; tone: string }) {
  return (
    <div className="col-6 col-xl-3">
      <div className={`adm-policy-key bg-${tone}-lt`}>
        <div className="adm-policy-key-value">{value}</div>
        <div className="fw-bold">{label}</div>
        <div className="small text-secondary">{note}</div>
      </div>
    </div>
  );
}

function Todo({ icon, title, where, body, tone = "primary" }: { icon: string; title: string; where: string; body: string; tone?: string }) {
  return (
    <div className="adm-policy-case d-flex gap-3">
      <span className={`avatar rounded-circle bg-${tone}-lt flex-shrink-0`}><i className={`ti ti-${icon}`} aria-hidden="true" /></span>
      <div style={{ minWidth: 0 }}>
        <div className="fw-bold">{title}</div>
        <div className="small text-primary mb-1"><i className="ti ti-map-pin me-1" aria-hidden="true" />{where}</div>
        <div>{body}</div>
      </div>
    </div>
  );
}

/** 단계 흐름 그림. PC 는 두 줄 그리드(화살표 순서 번호), 모바일은 세로로 쌓인다. */
function Flow({ steps }: { steps: { icon: string; title: string; note: string }[] }) {
  return (
    <div className="adm-policy-flow">
      {steps.map((step, i) => (
        <Fragment key={step.title}>
          <div className="adm-policy-flow-step">
            <span className="avatar avatar-sm rounded-circle bg-primary text-white flex-shrink-0">{i + 1}</span>
            <div style={{ minWidth: 0 }}>
              <div className="fw-bold"><i className={`ti ti-${step.icon} me-1 text-primary`} aria-hidden="true" />{step.title}</div>
              <div className="small text-secondary">{step.note}</div>
            </div>
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/** 기한 막대 길이의 기준(가장 긴 기한). */
const LONGEST_DAYS = Math.max(NO_REPLY_DAYS, MATCH_TICKET_DEADLINE_DAYS, MUTUAL_VISIBLE_DAYS);

/** 기한 막대. 가장 긴 기한을 100% 로 본다. 모바일은 제목·막대·결과를 위아래로 쌓는다. */
function Deadline({ label, days, result, danger = false }: { label: string; days: number; result: string; danger?: boolean }) {
  const width = Math.max(14, Math.round((days / LONGEST_DAYS) * 100));

  return (
    <div className="adm-policy-deadline">
      <div className="fw-bold">{label}</div>
      <div className="progress" style={{ height: "1.75rem" }}>
        <div className={`progress-bar fw-bold ${danger ? "bg-orange" : "bg-azure"}`} style={{ width: `${width}%` }}>{days}일</div>
      </div>
      <div><span className={`badge ${danger ? "bg-red text-white" : "bg-secondary-lt"}`}>{danger ? "⚠ " : ""}{result}</span></div>
    </div>
  );
}

function Reason({ title, text }: { title: string; text: string }) {
  return (
    <div className="adm-policy-case d-flex flex-column flex-sm-row gap-1 gap-sm-3">
      <span className="badge bg-red-lt align-self-start">{title}</span>
      <span>“{text}”</span>
    </div>
  );
}

function Step({ tone, icon, children }: { tone: string; icon: string; children: ReactNode }) {
  return (
    <div className={`d-flex align-items-center gap-2 rounded p-3 bg-${tone}-lt`}>
      <i className={`ti ti-${icon} fs-2`} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

function Arrow() {
  return <div className="text-center text-secondary py-1" aria-hidden="true"><i className="ti ti-arrow-down fs-2" /></div>;
}

function Rule({ title, body }: { title: string; body: string }) {
  return (
    <div className="col-12 col-md-6">
      <div className="adm-policy-case h-100">
        <div className="fw-bold mb-1">{title}</div>
        <div>{body}</div>
      </div>
    </div>
  );
}

function Callout({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div className="d-flex gap-2 rounded bg-blue-lt p-3 mt-3">
      <i className={`ti ti-${icon} mt-1`} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
