/* eslint-disable @next/next/no-img-element -- 이미지로 내보낼 그림이라 next/image(지연 로딩·srcset) 대신 원본 img 를 그대로 그린다 */
import { Fragment } from "react";
import { OPEN_EVENT, formatPrice } from "@/features/payment/domain/payment";
import { MAX_INTRODUCE } from "@/features/introduction/domain/introduction-rules";
import { GENDER, PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PUSH_MESSAGE } from "@/features/push/domain/push";
import { discountRate, feeText, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { COMPARE_NOTE, DOCS_PRIVATE_NOTE, KEEP_CHOSEN, PREF_STORY, commonNotices } from "@/features/marketing/domain/brand-story";
import { detailArtworkContent } from "@/features/marketing/components/detail-artwork-content";
import { OFFLINE, SAMPLE_PROFILES, Section, Heading, SampleProfile, SamplePushPhone, SamplePickPhone, SampleHomePhone, SampleReceivedPhone, SampleConfirmPhone, SampleContactPhone } from "@/features/marketing/components/DetailPageArtworkParts";

export interface DetailPlan {
  name:         string;
  profileCount: number;
}

/**
 * 그림에 들어가는 값. 외부 판매 플랫폼은 외부 경로 안내를 금지하므로 사이트 주소·오픈채팅 같은 연결 경로는 넣지 않는다.
 * 구매하면 운영진이 직접 연락해 가입 방법과 안내를 전한다.
 */
export interface DetailPageData {
  platform:  DetailPlatform;
  plans:     DetailPlan[]; // 원본 ticket_plans (가격은 플랫폼 판매가라 쓰지 않는다)
  prefItems: string[];     // 원본 PREF_ITEMS
  options:   DetailOption[]; // 플랫폼 상품 옵션(가격은 DB marketing_platform_prices). 옵션이 없는 플랫폼은 빈 배열
  lifetimePrice: number; // 평생소개권 가격(DB ticket_plans.price). 정액 플랫폼(문토·네이버)의 참가비
}

/**
 * 프립·문토에 올릴 상세페이지 그림(폭 DETAIL_WIDTH). 관리자 상세페이지 화면이 미리보기로 그리고, 그대로 이미지로 내보낸다.
 * 숫자·문구는 서비스의 원본 상수와 DB 값을 그대로 읽는다(기한·선호 조건 개수·한 번에 소개하는 인원·소개권·오픈 기간 이벤트(평생소개권)·매칭권 정책·알림 문구).
 * 흐름: 첫 화면 → 운영진 소개 → 문제 제기(앱은 가볍고 결혼정보회사는 부담) → 비교표 → 걱정과 답 → 오프라인 신뢰 → 온라인으로 옮긴 기준 → 선호 조건
 *       → 운영·개발을 직접 하는 강점 → 가입 심사 단계 → 매너 관리 → 프로필 미리보기 → 가입 조건 → 이용 순서 → 가격표 → 개인정보 → 질문(말풍선) → 유의사항 → 마무리.
 */
export function DetailPageArtwork({ data }: { data: DetailPageData }) {
  const {
    platform,
    fixed,
    feeLabel,
    policyNotices,
    openingNotice,
    openingAlert,
    worries,
    facts,
    bridge,
    onlineFlow,
    options,
    events,
    compare,
    crew,
    ownStrengths,
    easyPoints,
    standards,
    manner,
    year,
    joinPeople,
    joinDocs,
    privacy,
    faqs,
  } = detailArtworkContent(data);

  return (
    <div className="dp-root">
      {/* 첫 화면 */}
      <Section className="dp-hero">
        {/* 클릭 유도 띠. 프립은 이미지마다 링크를 달 수 있어 어느 이미지를 눌러도 안내 페이지로 이동한다. 주소는 그림에 적지 않는다(플랫폼이 외부 주소 노출을 막는다). */}
        {fixed ? null : (
          <div className="dp-cta" role="note">
            <i className="ti ti-pointer-heart" aria-hidden="true" />
            <div>
              <b>신청 전에 먼저 구경해 보세요</b>
              <span>상세페이지 아무 곳이나 누르면 로테이블 온라인 안내 페이지로 이동해요</span>
            </div>
            <i className="ti ti-chevron-right" aria-hidden="true" />
          </div>
        )}
        <div className="dp-brand">
          <img src="/rotable-logo.png" alt="" width={74} height={74} />
          <span>Rotable Online</span>
        </div>
        <span className="dp-free-badge">🎁 {OPEN_EVENT.title} · {OPEN_EVENT.period}</span>
        <p className="dp-hero-eyebrow">오프라인 소개팅 로테이블이 만든 온라인 소개팅</p>
        {fixed ? (
          <h1 className="dp-hero-title">지금 오픈 기간에만,<br />{OPEN_EVENT.planName}을 <em>{feeLabel}</em>{data.lifetimePrice === 0 ? "로" : "에"} 드려요</h1>
        ) : (
          <h1 className="dp-hero-title">데이팅 앱은 너무 가볍고,<br />결혼정보회사는 <em>너무 부담</em>스러웠다면</h1>
        )}
        <p className="dp-hero-lead">{fixed ? <>운영진이 직접 고른 분을 소개해 드려요.<br />중요한 조건은 꼭 맞추고, 서로 원할 때만 연락처를 공개해요.</> : <>오프라인 소개팅을 운영하는 로테이블이<br />심사한 회원만, 운영진이 직접 소개해요.</>}</p>
        <div className="dp-hero-photo">
          <img src={`${OFFLINE}/rotation-1.jpg`} alt="" />
          <span>로테이블 오프라인 1:1 로테이션 소개팅 현장</span>
        </div>
        {/* 구매 전에 알아야 할 핵심을 맨 위에 먼저 밝힌다(가입 심사·제출 서류·가입 조건). 자세한 내용은 아래 가입 조건에 있다. */}
        <ul className="dp-facts" aria-label="참여 전 꼭 확인">
          {facts.map((f) => (
            <li key={f.title}>
              <i className={`ti ti-${f.icon}`} aria-hidden="true" />
              <b>{f.title}</b>
              <span>{f.body}</span>
            </li>
          ))}
        </ul>
        {openingAlert}
        <div className="dp-event">
          <span className="dp-event-tag">{fixed ? OPEN_EVENT.period : `🎁 ${OPEN_EVENT.title} · ${OPEN_EVENT.period}`}</span>
          {fixed ? (
            <>
              <b>{`${OPEN_EVENT.planName} · ${OPEN_EVENT.package}`}</b>
              <span className="dp-event-note">{platform.name} 참가비 {feeLabel}</span>
            </>
          ) : (
            <>
              {/* 이벤트 옵션마다 흰 칸: 번호 · 이름 · 구성 · 가격. 두 칸을 나란히 두고 가운데에 "또는" */}
              <div className="dp-event-options">
                {events.map((o, i) => (
                  <Fragment key={o.name}>
                    {i > 0 ? <span className="dp-event-or">또는</span> : null}
                    <div className="dp-event-option">
                      <span className="dp-event-option-no">{i + 1}</span>
                      <p className="dp-event-option-name">{o.name}</p>
                      <p className="dp-event-option-body">{o.body}</p>
                      <p className="dp-event-option-price">{feeText(o.price)}</p>
                    </div>
                  </Fragment>
                ))}
              </div>
              <span className="dp-event-note">{events.length}가지 중 하나를 골라요</span>
            </>
          )}
        </div>
      </Section>

      {/* 정액 참가비 플랫폼: 참가비 한 번으로 횟수 걱정 없이 계속 소개받는다는 점을 바쁜 분께 와닿게 먼저 강조한다. 구성은 OPEN_EVENT.package(원본)를 나눠 쓴다. */}
      {fixed ? (
        <Section>
          <Heading
            eyebrow="For busy you"
            title={<>횟수 걱정 없이,<br /><em className="dp-em">{feeLabel}</em>{data.lifetimePrice === 0 ? "로" : " 한 번으로"} 계속 소개받아요</>}
            lead="퇴근하면 지치고, 소개팅 알아볼 시간은 늘 부족하죠. 프로필을 하나하나 훑고 소개를 부탁하고 약속을 조율하는 번거로움을 줄였어요. 운영진이 어울리는 분을 직접 골라 소개해 드려요."
          />
          <div className="dp-chips">
            {OPEN_EVENT.package.split(" + ").map((item) => <span key={item} className="dp-chip">{item}</span>)}
          </div>
          <div className="dp-event dp-event-block">
            <span className="dp-event-tag">{platform.name} 참가비 · {OPEN_EVENT.period}</span>
            <b>{feeLabel}{data.lifetimePrice === 0 ? "로" : " 한 번으로"} 시작해요</b>
            <span className="dp-event-note">고르고 기다리는 시간은 운영진이 덜어 드릴게요.</span>
          </div>
        </Section>
      ) : null}

      {/* 운영진 소개: 첫 화면 바로 다음에 누가 소개하는지 먼저 밝힌다 */}
      <Section>
        <Heading eyebrow="Crew Rotable" title={<>소개팅을<br /><em className="dp-em">직접 운영해 온 전문 운영진</em>이 해요</>} lead="처음 심사부터 소개, 연락처 공개까지 같은 운영진이 맡아요. 알고리즘에만 맡기지 않고 사람이 직접 보고 골라요." />
        <div className="dp-crew-photo">
          <img src={`${OFFLINE}/rotation-4.jpg`} alt="" />
          <span>로테이블 운영진이 진행하는 오프라인 소개팅 현장</span>
        </div>
        <div className="dp-crew">
          {crew.map((c) => (
            <div key={c.title} className="dp-crew-item">
              <span className="dp-crew-icon"><i className={`ti ti-${c.icon}`} aria-hidden="true" /></span>
              <div>
                <p className="dp-card-title">{c.title}</p>
                <p className="dp-card-body">{c.body}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* 문제 제기: 앱과 결혼정보회사 사이 */}
      <Section className="dp-soft">
        <div className="dp-ask">
          <p className="dp-ask-q">진지한 만남에<br />수백만 원까지 필요할까요?</p>
          <div className="dp-ask-ring">
            <span className="dp-ask-left">심사를 통과한 회원</span>
            <img src="/rotable-logo.png" alt="" width={140} height={140} />
            <span className="dp-ask-right">오프라인 운영진</span>
          </div>
          <p className="dp-ask-a"><b>심사를 통과한 회원</b>만,<br /><b>오프라인 운영진</b>이 직접 소개해요.</p>
        </div>
      </Section>

      {/* 비교표 */}
      <Section>
        <Heading eyebrow="Why Rotable" title="비교해 보세요" />
        <div className="dp-compare">
          <div className="dp-compare-head"><span /><span>결혼정보회사</span><span>소개팅 앱</span><span className="dp-compare-ours">로테이블</span></div>
          {compare.map((row) => (
            <div key={row.label} className="dp-compare-row">
              <b>{row.label}</b><span>{row.agency}</span><span>{row.app}</span><span className="dp-compare-ours">{row.ours}</span>
            </div>
          ))}
        </div>
        <p className="dp-caption">{COMPARE_NOTE}</p>
      </Section>

      {/* 걱정과 답 */}
      <Section className="dp-soft">
        <Heading eyebrow="Why Rotable" title={<>이런 걱정,<br />로테이블이 덜어 드려요</>} />
        <div className="dp-worries">
          {worries.map((w) => (
            <div key={w.q} className="dp-worry">
              <p className="dp-worry-q">{w.q}</p>
              <p className="dp-worry-a">{w.a[0]}<b>{w.a[1]}</b>{w.a[2]}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 오프라인 */}
      <Section>
        <Heading
          eyebrow="Offline Rotable"
          title={<>만남을 직접 이어 온<br />오프라인 로테이블</>}
          lead="로테이블은 1:1 로테이션 소개팅과 와인파티를 오프라인에서 직접 운영해요. 현장에서 만남을 이어 온 그 운영진이 온라인 소개도 맡아요."
        />
        <div className="dp-photos">
          {["rotation-2", "rotation-3", "wine-1", "wine-2"].map((name) => <img key={name} src={`${OFFLINE}/${name}.jpg`} alt="" />)}
        </div>
        <p className="dp-caption">실제 오프라인 행사 현장이에요. 참가자 얼굴은 가렸어요.</p>
        <h3 className="dp-subtitle">오프라인 행사 참가 후기</h3>
        <div className="dp-reviews">
          {[1, 2, 3, 4].map((n) => <div key={n} className="dp-review"><img src={`${OFFLINE}/review-${n}.jpg`} alt="" /></div>)}
        </div>
        <p className="dp-caption">오프라인 행사 참가자가 남긴 실제 후기 캡처예요. 이름과 사진은 가렸어요.</p>
      </Section>

      {/* 오프라인 → 온라인 */}
      <Section className="dp-soft">
        <Heading
          eyebrow="Offline to Online"
          title={<>오프라인에서 지켜 온 기준,<br />온라인에서도 그대로예요</>}
          lead="화면 너머의 만남이라 더 신중하게. 현장에서 쌓아 온 운영 방식을 온라인 소개에 그대로 옮겼어요."
        />
        <div className="dp-bridge">
          <div className="dp-bridge-head"><span>오프라인 로테이블</span><span>온라인 로테이블</span></div>
          {bridge.map((row) => (
            <div key={row.offline} className="dp-bridge-row">
              <p>{row.offline}</p>
              <i className="ti ti-arrow-right" aria-hidden="true" />
              <p className="dp-bridge-online">{row.online}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 가입 조건: 이용 순서 바로 위에 두어 구매 전에 확인하게 한다 */}
      <Section>
        <Heading eyebrow="Join" title={<>이런 분이라면<br />함께할 수 있어요</>} lead={`참여 전에 가입 조건을 꼭 확인해 주세요. ${year}년 기준이며, 조건에 맞지 않으면 가입이 승인되지 않아요.`} />
        <div className="dp-join-people">
          {joinPeople.map((p) => (
            <div key={p.gender} className={`dp-join-person dp-join-${p.gender === GENDER.MALE ? "m" : "f"}`}>
              <span className="dp-join-avatar"><i className={`ti ti-${p.gender === GENDER.MALE ? "man" : "woman"}`} aria-hidden="true" /></span>
              <div>
                <p className="dp-join-who">{p.label}</p>
                <ul className="dp-join-rules">
                  {p.rules.map((rule) => <li key={rule}><i className="ti ti-circle-check" aria-hidden="true" />{rule}</li>)}
                </ul>
              </div>
            </div>
          ))}
        </div>
        {fixed ? (
          <>
            <p className="dp-subtitle">가입 안내</p>
            <p className="dp-price-note">가입에 필요한 준비물과 방법은 <b>참여 후 운영진이 직접 안내</b>해요.</p>
          </>
        ) : (
          <>
            <p className="dp-subtitle">가입할 때 준비해 주세요</p>
            <div className="dp-join">
              {joinDocs.map((c) => (
                <div key={c.title} className="dp-join-item">
                  <span className="dp-join-icon"><i className={`ti ti-${c.icon}`} aria-hidden="true" /></span>
                  <div>
                    <p className="dp-join-title">{c.title}</p>
                    <p className="dp-join-body">{c.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="dp-caption">{DOCS_PRIVATE_NOTE}</p>
          </>
        )}
      </Section>

      {/* 이용 순서(구매 → 만남) */}
      <Section className="dp-soft">
        <Heading eyebrow="Online Rotable" title={<>참여부터 만남까지<br />이렇게 진행돼요</>} lead={`참여부터 연락처 공개까지, 단계마다 무엇을 하고 어떤 알림을 받는지 순서대로 보여 드려요.`} />
        <ol className="dp-timeline">
          {onlineFlow.map((f, i) => {
            const push = f.push ? PUSH_MESSAGE[f.push] : null;

            return (
              <li key={f.title} className="dp-timeline-item">
                <span className="dp-timeline-no">{i + 1}</span>
                <div className="dp-timeline-card">
                  <p className="dp-timeline-title"><i className={`ti ti-${f.icon}`} aria-hidden="true" />{f.title}</p>
                  <p className="dp-card-body">{f.body}</p>
                  {f.note ? <p className="dp-timeline-note">{f.note}</p> : null}
                  {push ? (
                    <div className="dp-notif">
                      <img src="/rotable-logo.png" alt="" width={54} height={54} />
                      <div>
                        <b>{push.title}</b>
                        <span>{push.body}</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
        {openingAlert}
      </Section>

      {/* 로테이블만의 강점: 운영도 개발도 직접 */}
      <Section>
        <Heading eyebrow="Made by Rotable" title={<>운영도, 개발도<br /><em className="dp-em">로테이블이 직접</em> 해요</>} lead="소개팅을 직접 운영해 온 사람들이 온라인 서비스까지 직접 만들었어요. 그래서 소개는 꼼꼼하고, 시스템은 빈틈없어요." />
        <div className="dp-cards">
          {ownStrengths.map((item, i) => (
            <div key={item.title} className="dp-card dp-strength">
              <div>
                <p className="dp-no">{String(i + 1).padStart(2, "0")}</p>
                <p className="dp-card-title">{item.title}</p>
                <p className="dp-card-body">{item.body}</p>
              </div>
              <i className={`ti ti-${item.icon} dp-strength-icon`} aria-hidden="true" />
            </div>
          ))}
        </div>
      </Section>

      {/* 선호 조건 */}
      <Section className="dp-soft">
        <Heading
          eyebrow="Must-have"
          title={<>포기할 수 없는 조건,<br />꼭 맞춰서 소개해요</>}
          lead={`원하는 분의 조건을 적고, 그중 꼭 지켜야 할 조건을 선호 조건으로 골라요. ${fixed ? `${OPEN_EVENT.planName}으로 ${PREF_PICK_LIMIT.DEFAULT}개를 고를 수 있어요.` : `기본 ${PREF_PICK_LIMIT.DEFAULT}개를 계속 쓰고, 따로 추가해 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.`}`}
        />
        <div className="dp-chips">
          {data.prefItems.map((label) => <span key={label} className="dp-chip">{label}</span>)}
        </div>
        <p className="dp-pick-ok"><i className="ti ti-circle-check" aria-hidden="true" /> {PREF_STORY.ok}</p>
        <p className="dp-caption">{PREF_STORY.caption}</p>
      </Section>

      {/* 가입 심사 단계 */}
      <Section>
        <Heading eyebrow="Our standards" title={<>믿을 수 있는 분만,<br />가입 전 {standards.length}단계 확인</>} lead="가입한 분의 정보를 운영진이 한 분씩 직접 확인하고, 통과한 분만 소개받고 소개돼요." />
        <ol className="dp-steps">
          {standards.map((step, i) => (
            <li key={step.title}>
              <span className="dp-steps-no"><i className="ti ti-check" aria-hidden="true" /></span>
              <div>
                <p className="dp-steps-title">{i + 1}단계 · {step.title}</p>
                <p className="dp-card-body">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        {fixed ? null : <p className="dp-caption">{DOCS_PRIVATE_NOTE}</p>}
      </Section>

      {/* 매너 관리 */}
      <Section className="dp-dark">
        <Heading eyebrow="Manner & Safety" title={<>약속을 지키는 회원만<br />남도록 관리해요</>} />
        <div className="dp-manner">
          {manner.map((m) => (
            <div key={m.title} className="dp-manner-item">
              <i className={`ti ti-${m.icon}`} aria-hidden="true" />
              <p className="dp-card-title">{m.title}</p>
              <p className="dp-card-body">{m.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 프로필 미리보기 */}
      <Section>
        <Heading eyebrow="Profile preview" title={<>소개받는 프로필을<br />미리 확인해 보세요</>} lead="사진과 기본 정보, 취미, 성격 및 연애관, 매력포인트, 만나고 싶은 분까지 한 화면에서 보고 마음을 정해요." />
        <div className="dp-phones">
          {SAMPLE_PROFILES.map((p) => <SampleProfile key={p.name} profile={p} year={year} />)}
        </div>
        <p className="dp-caption">예시 프로필이에요. 실제 회원이 아니며, 얼굴은 모자이크했어요.</p>
      </Section>

      {/* 쉽고 깔끔한 이용: 화면·과정이 단순하다는 장점(원본 EASY_POINTS, 랜딩과 같다). 바로 아래 서비스 화면 예시로 보여 준다 */}
      <Section>
        <Heading eyebrow="Simple & Clean" title={<>복잡한 건 운영진이,<br /><em className="dp-em">회원님은 마음만</em> 정하세요</>} lead="프로필을 넘겨 보고, 대화를 이어 가고, 약속을 조율하는 번거로움을 덜었어요. 화면은 깔끔하게, 과정은 단순하게 만들었어요." />
        <div className="dp-cards">
          {easyPoints.map((item) => (
            <div key={item.title} className="dp-card dp-strength">
              <div>
                <p className="dp-card-title">{item.title}</p>
                <p className="dp-card-body">{item.body}</p>
              </div>
              <i className={`ti ti-${item.icon} dp-strength-icon`} aria-hidden="true" />
            </div>
          ))}
        </div>
      </Section>

      {/* 서비스 화면 예시: 알림 → 선호 조건 → 홈 → 받은 소개 → 매칭 희망 확인 → 연락처 공개. 실제 화면과 같은 구성에 지어낸 값(가짜 번호)만 쓴다(service-screens.ts) */}
      <Section className="dp-soft">
        <Heading eyebrow="Service screens" title={<>이렇게 <em className="dp-em">직접 골라서</em>,<br />서로 원할 때만 이어져요</>} lead="꼭 지킬 조건을 직접 고르고, 두 분 모두 마음이 맞을 때만 연락처가 공개돼요. 실제 서비스 화면 그대로 보여 드려요." />
        <div className="dp-phones dp-phones-flow">
          {[
            { step: "1", label: "꼭 지킬 조건을 직접 골라요",      phone: <SamplePickPhone /> },
            { step: "2", label: "운영진이 소개하면 알림이 와요",    phone: <SamplePushPhone /> },
            { step: "3", label: "홈에서 한눈에 확인해요",           phone: <SampleHomePhone /> },
            { step: "4", label: "프로필을 보고 마음을 정해요",      phone: <SampleReceivedPhone /> },
            { step: "5", label: "매칭 희망은 한 번 더 확인해요",    phone: <SampleConfirmPhone /> },
            { step: "6", label: "서로 원할 때만 연락처가 공개돼요", phone: <SampleContactPhone /> },
          ].map((f) => (
            <figure key={f.step} className="dp-figure">
              {f.phone}
              <figcaption><i>{f.step}</i>{f.label}</figcaption>
            </figure>
          ))}
        </div>
        <p className="dp-caption">예시 화면이에요. 실제 회원 정보가 아니며, 번호도 가짜예요.</p>
      </Section>

      {/* 이용 안내 */}
      <Section className="dp-soft">
        <Heading eyebrow={fixed ? "Open Event" : "Membership"} title={fixed ? `${OPEN_EVENT.title} 안내` : "가격 안내"} lead={fixed ? undefined : `${OPEN_EVENT.title}는 ${OPEN_EVENT.period}이에요. 이벤트 옵션은 한 분이 하나만 고를 수 있어요.`} />
        {fixed ? (
          <div className="dp-cards">
            <div className="dp-event dp-event-block" style={{ marginTop: 0 }}>
              <span className="dp-event-tag">{platform.name} 참가비</span>
              <b>{feeLabel}</b>
              <span className="dp-event-note">{OPEN_EVENT.planName} · {OPEN_EVENT.period}</span>
            </div>
            {[
              { pill: "소개", title: "소개 횟수 제한 없음", body: `운영진이 계속 직접 소개해요. 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요`, tag: "포함" },
              { pill: "선호 조건", title: `선호 조건 ${PREF_PICK_LIMIT.DEFAULT}개 선택`, body: "꼭 지켜야 할 조건에 맞는 분을 먼저 찾아요", tag: "포함" },
              { pill: "Match", title: "매칭권", body: "서로 매칭 희망이 되면 각자 따로 구매해요. 두 분 모두 확인되면 연락처가 공개돼요", tag: "별도" },
            ].map((item) => (
              <div key={item.title} className="dp-card dp-price">
                <div>
                  <span className="dp-pill">{item.pill}</span>
                  <p className="dp-card-title">{item.title}</p>
                  <p className="dp-card-body">{item.body}</p>
                </div>
                <span className="dp-price-tag">{item.tag}</span>
              </div>
            ))}
          </div>
        ) : (
          <PriceTable options={options} plans={data.plans} platformName={platform.name} />
        )}
        {/* 소개권을 다 써도 "나를 선택한 분"은 계속 온다: 구매를 망설이는 분께 가장 큰 장점이라 카드보다 크게 강조한다. 평생소개권(정액)은 소개가 끝나지 않아 보여 주지 않는다 */}
        {fixed ? null : (
        <div className="dp-keep">
          <i className="ti ti-heart-handshake dp-keep-icon" aria-hidden="true" />
          <span className="dp-keep-tag">{KEEP_CHOSEN.tag}</span>
          <p className="dp-keep-title">{KEEP_CHOSEN.title}</p>
          <p className="dp-keep-body">{KEEP_CHOSEN.body[0]}<b>{KEEP_CHOSEN.body[1]}</b>{KEEP_CHOSEN.body[2]}</p>
        </div>
        )}
        {fixed ? (
          <div className="dp-event dp-event-block">
            <span className="dp-event-tag">{OPEN_EVENT.title} · {OPEN_EVENT.period}</span>
            <b>{`${OPEN_EVENT.planName} · ${OPEN_EVENT.package}`}</b>
            <span className="dp-event-note">{`${platform.name} 참가비는 ${feeLabel}${data.lifetimePrice === 0 ? "예요" : "이에요"}. 한 계정에 한 번만 받을 수 있어요.`}</span>
          </div>
        ) : null}
      </Section>

      {/* 개인정보 보호 */}
      <Section className="dp-soft">
        <Heading eyebrow="Privacy & Security" title={<>내 정보는<br />이렇게 지켜요</>} lead="소개팅이라 내 정보가 더 조심스러운 거 알아요. 이것만은 꼭 지킬게요." />
        <div className="dp-cards">
          {privacy.map((item) => (
            <div key={item.title} className="dp-card dp-strength">
              <div>
                <p className="dp-card-title">{item.title}</p>
                <p className="dp-card-body">{item.body}</p>
              </div>
              <i className={`ti ti-${item.icon} dp-strength-icon`} aria-hidden="true" />
            </div>
          ))}
        </div>
      </Section>

      {/* 자주 묻는 질문 */}
      <Section>
        <Heading eyebrow="Q&A" title="자주 묻는 질문" />
        <dl className="dp-qna">
          {faqs.map((f) => (
            <div key={f.q}>
              <dt>{f.q}</dt>
              <dd>{f.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* 유의사항 */}
      <Section className="dp-soft">
        <Heading eyebrow="Notice" title="유의사항" />
        <ul className="dp-notice">
          {commonNotices(fixed).map((text) => <li key={text}>{text}</li>)}
          <li>{openingNotice}</li>
          <li>참여 신청 후 운영진이 연락드려 가입 방법을 안내해요. 심사 결과에 따라 이용이 어려울 수 있어요.</li>
          {policyNotices.map((text) => <li key={text}>{text}</li>)}
        </ul>
      </Section>

      {/* 마무리 */}
      <Section className="dp-closing">
        <img src="/rotable-logo.png" alt="" width={122} height={122} />
        <p className="dp-closing-lead">{fixed ? `${OPEN_EVENT.period}, ${feeLabel}${data.lifetimePrice === 0 ? "로" : "으로"} 시작할 수 있어요` : `${OPEN_EVENT.title}가 진행 중이에요 · ${OPEN_EVENT.period}`}</p>
        <p className="dp-closing-title">다음 소개는 당신 차례예요</p>
        <span className="dp-closing-sub">오프라인과 온라인을 함께 운영하는 로테이블</span>
      </Section>
    </div>
  );
}

/**
 * 옵션 플랫폼(프립)의 가격표. 묶음마다(오픈 이벤트 택1 → 소개권 → 따로 사는 것) 이름·구성·정가(줄 그음)·판매가·할인율을 보여 준다.
 * 소개권의 소개 수는 ticket_plans(plans)에서 읽고, 가격은 플랫폼 옵션(DETAIL_PLATFORMS.options)이 원본이다.
 */
function PriceTable({ options, plans, platformName }: { options: readonly DetailOption[]; plans: DetailPlan[]; platformName: string }) {
  const groups = [
    { key: "event", title: `${OPEN_EVENT.title} · 택1`, tag: OPEN_EVENT.period },
    { key: "plan",  title: "소개권",                     tag: "소개 수만큼" },
    { key: "extra", title: "필요할 때 따로",             tag: "추가 구매" },
  ] as const;

  return (
    <div className="dp-plans">
      {groups.map((g) => {
        const rows = options.filter((o) => o.group === g.key);
        if (rows.length === 0) {
          return null;
        }

        return (
          <div key={g.key} className={`dp-plans-group dp-plans-${g.key}`}>
            <p className="dp-plans-title">{g.title} <span>{g.tag}</span></p>
            {rows.map((o) => {
              const count = o.plan === null ? null : plans.find((p) => p.name === o.plan)?.profileCount ?? null;
              const rate  = discountRate(o);

              return (
                <div key={o.name} className="dp-plans-row">
                  <div>
                    <p className="dp-plans-name">{o.name}{o.once ? <span className="dp-plans-once">1인 1회</span> : null}</p>
                    <p className="dp-plans-body">{count !== null ? `소개 ${count}명 · ` : ""}{o.body}</p>
                  </div>
                  <div className="dp-plans-price">
                    {o.list !== null ? <s>{o.list.toLocaleString("ko-KR")}원</s> : null}
                    <b>{rate !== null ? <em>{rate}%</em> : null}{formatPrice(o.price)}</b>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
      <p className="dp-caption">유료 옵션은 {platformName} 리뷰 약속 특가예요. 옵션과 가격은 {platformName} 상품 화면을 기준으로 해요.</p>
    </div>
  );
}
