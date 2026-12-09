/* eslint-disable @next/next/no-img-element -- 이미지로 내보낼 그림이라 next/image(지연 로딩·srcset) 대신 원본 img 를 그대로 그린다 */
import { OPEN_EVENT } from "@/features/payment/domain/payment";
import { MAX_INTRODUCE } from "@/features/introduction/domain/introduction-rules";
import { GENDER, PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PUSH_MESSAGE } from "@/features/push/domain/push";
import type { DetailPlatform } from "@/features/marketing/domain/detail-page";
import { detailArtworkContent } from "@/features/marketing/components/detail-artwork-content";
import { OFFLINE, SAMPLE_PROFILES, Section, Heading, SampleProfile } from "@/features/marketing/components/DetailPageArtworkParts";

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
}

/**
 * 프립·문토에 올릴 상세페이지 그림(폭 DETAIL_WIDTH). 관리자 상세페이지 화면이 미리보기로 그리고, 그대로 이미지로 내보낸다.
 * 숫자·문구는 서비스의 원본 상수와 DB 값을 그대로 읽는다(기한·중요 조건 개수·한 번에 소개하는 인원·이용권·오픈 기간 이벤트(평생소개권)·매칭권 정책·알림 문구).
 * 흐름: 오프라인에서 쌓은 신뢰 → 그 기준을 그대로 옮긴 온라인 소개 → 실제 화면 → 구매·이용 → 안심 → 질문·유의사항.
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
    strengths,
    year,
    joinPeople,
    joinDocs,
    safety,
    privacy,
    faqs,
  } = detailArtworkContent(data);

  return (
    <div className="dp-root">
      {/* 첫 화면 */}
      <Section className="dp-hero">
        <div className="dp-brand">
          <img src="/rotable-logo.png" alt="" width={74} height={74} />
          <span>Rotable Online</span>
        </div>
        <span className="dp-free-badge">🎁 {OPEN_EVENT.title} · {OPEN_EVENT.period}</span>
        <p className="dp-hero-eyebrow">오프라인 소개팅 로테이블이 만든 온라인 소개팅</p>
        {fixed ? (
          <h1 className="dp-hero-title">지금 오픈 기간에만,<br />{OPEN_EVENT.planName}을 <em>{feeLabel}</em>에 드려요</h1>
        ) : (
          <h1 className="dp-hero-title">현장에서 지켜 온 기준 그대로,<br /><em>온라인에서도 직접</em> 소개해요</h1>
        )}
        <p className="dp-hero-lead">{fixed ? <>운영진이 직접 고른 분을 소개해 드려요.<br />중요한 조건은 꼭 맞추고, 서로 원할 때만 연락처를 공개해요.</> : <>중요한 조건은 꼭 맞춘 분으로,<br />서로 원할 때만 연락처를 공개해요.</>}</p>
        <div className="dp-hero-photo">
          <img src={`${OFFLINE}/rotation-1.jpg`} alt="" />
          <span>로테이블 오프라인 1:1 로테이션 소개팅 현장</span>
        </div>
        {/* 구매 전에 알아야 할 핵심을 맨 위에 먼저 밝힌다(가입 심사·제출 서류·가입 조건). 자세한 내용은 아래 가입 조건에 있다. */}
        <ul className="dp-facts" aria-label={fixed ? "참여 전 꼭 확인" : "구매 전 꼭 확인"}>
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
          <span className="dp-event-tag">{OPEN_EVENT.period}</span>
          <b>{fixed ? `${OPEN_EVENT.planName} · ${OPEN_EVENT.package}` : `1. ${OPEN_EVENT.offer}`}</b>
          {fixed ? <span className="dp-event-note">{platform.name} 참가비 {feeLabel}</span> : null}
        </div>
      </Section>

      {/* 정액 참가비 플랫폼: 참가비 한 번으로 횟수 걱정 없이 계속 소개받는다는 점을 바쁜 분께 와닿게 먼저 강조한다. 구성은 OPEN_EVENT.package(원본)를 나눠 쓴다. */}
      {fixed ? (
        <Section>
          <Heading
            eyebrow="For busy you"
            title={<>횟수 걱정 없이,<br /><em className="dp-em">{feeLabel}</em> 한 번으로 계속 소개받아요</>}
            lead="퇴근하면 지치고, 소개팅 알아볼 시간은 늘 부족하죠. 프로필을 하나하나 훑고 소개를 부탁하고 약속을 조율하는 번거로움을 줄였어요. 운영진이 어울리는 분을 직접 골라 소개해 드려요."
          />
          <div className="dp-chips">
            {OPEN_EVENT.package.split(" + ").map((item) => <span key={item} className="dp-chip">{item}</span>)}
          </div>
          <div className="dp-event dp-event-block">
            <span className="dp-event-tag">{platform.name} 참가비 · {OPEN_EVENT.period}</span>
            <b>{feeLabel} 한 번으로 시작해요</b>
            <span className="dp-event-note">고르고 기다리는 시간은 운영진이 덜어 드릴게요.</span>
          </div>
        </Section>
      ) : null}

      {/* 걱정과 답 */}
      <Section className="dp-soft">
        <Heading eyebrow="Why Rotable" title={<>이런 걱정,<br />로테이블이 덜어 드려요</>} />
        <div className="dp-worries">
          {worries.map((w) => (
            <div key={w.q} className="dp-worry">
              <p className="dp-worry-q">{w.q}</p>
              <p className="dp-worry-a">{w.a}</p>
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
        <Heading eyebrow="Join" title={<>이런 분이라면<br />함께할 수 있어요</>} lead={`${fixed ? "참여" : "구매"} 전에 가입 조건을 꼭 확인해 주세요. ${year}년 기준이며, 조건에 맞지 않으면 가입이 승인되지 않아요.`} />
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
            <p className="dp-caption">신분증과 직업 증명은 운영진만 확인하고, 다른 회원에게는 보이지 않아요.</p>
          </>
        )}
      </Section>

      {/* 이용 순서(구매 → 만남) */}
      <Section className="dp-soft">
        <Heading eyebrow="Online Rotable" title={<>{fixed ? "참여" : "구매"}부터 만남까지<br />이렇게 진행돼요</>} lead={`${fixed ? "참여" : "구매"}부터 연락처 공개까지, 단계마다 무엇을 하고 어떤 알림을 받는지 순서대로 보여 드려요.`} />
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

      {/* 차별점 */}
      <Section>
        <Heading eyebrow="What's different" title="로테이블 온라인은 이렇게 달라요" />
        <div className="dp-cards">
          {strengths.map((s, i) => (
            <div key={s.title} className="dp-card dp-strength">
              <div>
                <p className="dp-no">{String(i + 1).padStart(2, "0")}</p>
                <p className="dp-card-title">{s.title}</p>
                <p className="dp-card-body">{s.body}</p>
              </div>
              <i className={`ti ti-${s.icon} dp-strength-icon`} aria-hidden="true" />
            </div>
          ))}
        </div>
      </Section>

      {/* 중요 조건 */}
      <Section className="dp-soft">
        <Heading
          eyebrow="Your standards"
          title={<>놓치고 싶지 않은 조건,<br />중요 조건으로 고르세요</>}
          lead={`원하는 분의 조건을 적고, 그중 꼭 지켜야 할 조건을 중요 조건으로 골라요. ${fixed ? `${OPEN_EVENT.planName}으로 ${PREF_PICK_LIMIT.DEFAULT}개를 고를 수 있어요.` : `기본 ${PREF_PICK_LIMIT.DEFAULT}개를 계속 쓰고, 따로 추가해 최대 ${PREF_PICK_LIMIT.MAX}개까지 늘릴 수 있어요.`}`}
        />
        <div className="dp-chips">
          {data.prefItems.map((label) => <span key={label} className="dp-chip">{label}</span>)}
        </div>
        <p className="dp-pick-ok"><i className="ti ti-circle-check" aria-hidden="true" /> 고른 중요 조건에 맞는 분을 먼저 찾아 소개해요</p>
      </Section>

      {/* 프로필 미리보기 */}
      <Section>
        <Heading eyebrow="Profile preview" title={<>소개받는 프로필을<br />미리 확인해 보세요</>} lead="사진과 기본 정보, 취미, 성격 및 연애관, 매력포인트, 만나고 싶은 분까지 한 화면에서 보고 마음을 정해요." />
        <div className="dp-phones">
          {SAMPLE_PROFILES.map((p) => <SampleProfile key={p.name} profile={p} year={year} />)}
        </div>
        <p className="dp-caption">예시 프로필이에요. 실제 회원이 아니며, 얼굴은 모자이크했어요.</p>
      </Section>

      {/* 이용 안내 */}
      <Section className="dp-soft">
        <Heading eyebrow={fixed ? "Open Event" : "Pricing"} title={fixed ? `${OPEN_EVENT.title} 안내` : "이용 안내"} />
        {fixed ? (
          <div className="dp-cards">
            <div className="dp-event dp-event-block" style={{ marginTop: 0 }}>
              <span className="dp-event-tag">{platform.name} 참가비</span>
              <b>{feeLabel}</b>
              <span className="dp-event-note">{OPEN_EVENT.planName} · {OPEN_EVENT.period}</span>
            </div>
            {[
              { pill: "소개", title: "소개 횟수 제한 없음", body: `운영진이 계속 직접 소개해요. 한 번에 최대 ${MAX_INTRODUCE}명씩 나눠 소개해요`, tag: "포함" },
              { pill: "중요 조건", title: `중요 조건 ${PREF_PICK_LIMIT.DEFAULT}개 선택`, body: "꼭 지켜야 할 조건에 맞는 분을 먼저 찾아요", tag: "포함" },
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
          <>
        <p className="dp-price-note"><i className="ti ti-info-circle" aria-hidden="true" /> 가격은 <b>{platform.name} 판매가</b>를 따라요. 플랫폼마다 가격이 다를 수 있으니 상품 옵션에서 확인해 주세요.</p>
        <div className="dp-cards">
          {data.plans.map((plan) => (
            <div key={plan.name} className="dp-card dp-price">
              <div>
                <span className="dp-pill">{plan.name}</span>
                <p className="dp-card-title">{plan.name} 이용권</p>
                <p className="dp-card-body">소개 {plan.profileCount}명</p>
              </div>
              <span className="dp-price-tag">{platform.name} 판매가</span>
            </div>
          ))}
          <div className="dp-card dp-price">
            <div>
              <span className="dp-pill dp-pill-soft">추가 옵션</span>
              <p className="dp-card-title">중요 조건 추가</p>
              <p className="dp-card-body">기본 {PREF_PICK_LIMIT.DEFAULT}개에 1개씩 따로 추가, 최대 {PREF_PICK_LIMIT.MAX}개까지</p>
            </div>
            <span className="dp-price-tag">{platform.name} 판매가</span>
          </div>
        </div>
          </>
        )}
        {/* 이용권을 다 써도 "나를 선택한 분"은 계속 온다: 구매를 망설이는 분께 가장 큰 장점이라 카드보다 크게 강조한다. 평생소개권(정액)은 소개가 끝나지 않아 보여 주지 않는다 */}
        {fixed ? null : (
        <div className="dp-keep">
          <i className="ti ti-heart-handshake dp-keep-icon" aria-hidden="true" />
          <span className="dp-keep-tag">이용권이 끝나도</span>
          <p className="dp-keep-title">나를 선택한 분은<br />계속 알려 드려요</p>
          <p className="dp-keep-body">소개를 모두 받은 뒤에도 다른 회원이 나를 매칭 희망하면 바로 알려 드려요.<br />마음이 맞으면 <b>이용권 없이 매칭권만으로</b> 만남을 이어 갈 수 있어요.</p>
        </div>
        )}
        {fixed ? null : (
          <>
        <p className="dp-divider"><span>서로 매칭 희망 후</span></p>
        <div className="dp-card dp-price">
          <div>
            <span className="dp-pill dp-pill-deep">Match</span>
            <p className="dp-card-title">매칭권 1회</p>
            <p className="dp-card-body">두 분 모두 매칭권이 확인되면 연락처가 공개돼요</p>
          </div>
          <span className="dp-price-tag">{platform.name} 판매가</span>
        </div>
          </>
        )}
        <div className="dp-event dp-event-block">
          <span className="dp-event-tag">{OPEN_EVENT.title} · {OPEN_EVENT.period}</span>
          <b>{fixed ? `${OPEN_EVENT.planName} · ${OPEN_EVENT.package}` : `1. ${OPEN_EVENT.offer}`}</b>
          <span className="dp-event-note">{fixed ? `${platform.name} 참가비 ${feeLabel}으로 이용할 수 있어요. 한 계정에 한 번만 받을 수 있어요.` : "구매를 확인하면 운영진이 지급해요. 한 계정에 한 번만 받을 수 있어요."}</span>
        </div>
      </Section>

      {/* 안심 */}
      <Section className="dp-dark">
        <Heading eyebrow="Safe meeting" title={<>안심하고 만날 수 있게,<br />로테이블이 지켜요</>} />
        <div className="dp-cards">
          {safety.map((s, i) => (
            <div key={s.title} className="dp-card dp-safe">
              <p className="dp-no">{i + 1}</p>
              <p className="dp-card-title">{s.title}</p>
              <p className="dp-card-body">{s.body}</p>
            </div>
          ))}
        </div>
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
        <dl className="dp-faq">
          {faqs.map((f) => (
            <div key={f.q}>
              <dt><span>Q.</span>{f.q}</dt>
              <dd><span>A.</span>{f.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* 유의사항 */}
      <Section className="dp-soft">
        <Heading eyebrow="Notice" title="유의사항" />
        <ul className="dp-notice">
          <li>미혼(결혼 경험 없음)인 분만 가입할 수 있어요. 사실과 다른 것이 확인되면 이용이 정지되고 탈퇴 처리될 수 있어요.</li>
          <li>가입 조건(나이·키·거주 지역)은 해마다 기준 연도에 맞춰 바뀌어요. {fixed ? "참여" : "구매"} 전에 꼭 확인해 주세요.</li>
          <li>운영진 심사 후 승인된 분만 이용할 수 있어요.</li>
          <li>{openingNotice}</li>
          <li>{fixed ? "참여 신청 후" : "구매 후"} 운영진이 연락드려 가입 방법을 안내해요. 심사 결과에 따라 이용이 어려울 수 있어요.</li>
          {policyNotices.map((text) => <li key={text}>{text}</li>)}
        </ul>
      </Section>

      {/* 마무리 */}
      <Section className="dp-closing">
        <img src="/rotable-logo.png" alt="" width={122} height={122} />
        <p className="dp-closing-lead">{fixed ? `${OPEN_EVENT.period}, ${feeLabel}으로 시작할 수 있어요` : `${OPEN_EVENT.title}가 진행 중이에요 · ${OPEN_EVENT.period}`}</p>
        <p className="dp-closing-title">{fixed ? "지금 참여하고 소개받아 보세요" : "지금 시작하고 이벤트 혜택을 받아 보세요"}</p>
        <span className="dp-closing-sub">오프라인과 온라인을 함께 운영하는 로테이블</span>
      </Section>
    </div>
  );
}
