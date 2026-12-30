import { GenderBadge } from "@/features/member/components/GenderBadge";
import { HintTip } from "@/shared/components/admin/HintTip";
import { MemberNameLink } from "@/features/member/components/MemberNameLink";
import { MemberPhotoPreview } from "@/features/member/components/MemberPhotoPreview";
import type { GalleryPhoto } from "@/features/member/components/PhotoGallery";
import { ADMIN_AUTO_PASS_LABEL, INTRO_RESPONSE, INTRO_RESPONSE_LABEL, INTRO_RETURN_LABEL, TICKET_STATUS_LABEL, type IntroResponse } from "@/features/payment/domain/payment";
import { formatDateTime } from "@/shared/lib/format-date";
import type { IntroHistoryRow } from "@/features/introduction/server/repository";

/** 매칭 성사의 기준 설명(소개 이력의 필터·열 제목·회원별 이력이 같이 쓴다). */
export const MATCH_HINT = "소개받은 회원과 소개된 상대가 서로 매칭 희망한 경우예요. 두 사람의 소개 기록(회원 → 상대, 상대 → 회원)이 모두 매칭 희망일 때 성사로 봐요.";

const RESPONSE_COLOR: Record<IntroResponse, string> = {
  [INTRO_RESPONSE.NONE]: "bg-yellow-lt",
  [INTRO_RESPONSE.OK]:   "bg-green-lt",
  [INTRO_RESPONSE.PASS]: "bg-secondary-lt",
};

/** 응답 배지와 답한 시각. response 가 null 이면 그쪽 기록 자체가 없다(상대가 이 회원을 소개받은 적 없음) → "소개받지 않음". */
function ResponseBadge({ response, autoPass, at, none = "-" }: { response: IntroResponse | null; autoPass: boolean; at?: Date | null; none?: string }) {
  if (response === null) {
    return <span className="text-secondary small">{none}</span>;
  }

  return (
    <>
      <span className={`badge ${RESPONSE_COLOR[response]}`}>{autoPass ? ADMIN_AUTO_PASS_LABEL : INTRO_RESPONSE_LABEL[response]}</span>
      {at ? <span className="text-secondary small d-block">{formatDateTime(at)}</span> : null}
    </>
  );
}

const REVERSE_NONE = "기록 없음"; // 상대 → 회원 방향의 기록이 없음(상대가 이 회원을 소개받지도, 이 회원에게 답하지도 않음)

/** 회원별 이력 모달: 반대 방향 기록이 없을 때 이름으로 풀어 쓴 안내(PC 표·모바일 카드가 같이 쓴다). */
const reverseNone = (r: IntroHistoryRow): string => `${r.targetName}님은 ${r.memberName}님을 소개받지 않아 답할 수 없어요`;

/**
 * 이 기록이 어떻게 생겼는가. 운영진이 소개했으면 "운영진 소개 · 관리자", 회원이 "나를 선택한 분"에서 답해서 생겼으면 "매칭 희망에 답함".
 * 답해서 생긴 기록은 운영진 소개가 아니라 소개 수를 쓰지 않고, 소개한 관리자도 없다.
 */
function HowBadge({ r, compact = false }: { r: IntroHistoryRow; compact?: boolean }) {
  if (r.source === "reply" && r.autoPass) {
    return <span className="badge bg-azure-lt">응답 기한 만료</span>;
  }
  if (compact) {
    return r.source === "reply"
      ? <span className="badge bg-azure-lt">매칭 희망에 답함</span>
      : <span className="badge bg-blue-lt">운영진 소개{r.adminName ? ` · ${r.adminName}` : ""}</span>;
  }

  return r.source === "reply" ? (
    <span className="d-inline-flex flex-column">
      <span className="badge bg-azure-lt align-self-start">매칭 희망에 답함</span>
      <span className="text-secondary small">{r.targetName}님이 먼저 매칭 희망 → 답함</span>
    </span>
  ) : (
    <span className="d-inline-flex flex-column">
      <span className="badge bg-blue-lt align-self-start">운영진 소개</span>
      <span className="text-secondary small">{r.adminName ?? "관리자 기록 없음"}</span>
    </span>
  );
}


/** 결과 배지: 매칭 성사 · 매칭권 상태 · 반환(소개 수 돌려줌). 해당 없으면 "-". */
function OutcomeBadges({ r }: { r: IntroHistoryRow }) {
  const badges = [
    r.matched ? <span key="m" className="badge bg-pink-lt">매칭 성사</span> : null,
    r.orderStatus !== null ? <span key="o" className="badge bg-purple-lt">매칭권 {TICKET_STATUS_LABEL[r.orderStatus]}</span> : null,
    r.returned ? <span key="r" className="badge bg-orange-lt" title="소개 수 1회를 돌려줬어요">반환 · {INTRO_RETURN_LABEL[r.returned]}</span> : null,
  ].filter(Boolean);

  return badges.length === 0 ? <span className="text-secondary">-</span> : <div className="d-flex flex-wrap gap-1">{badges}</div>;
}

/**
 * 소개 이력. 소개 1건 = 1행. 회원별 이력에서는 이미 정해진 쪽(hide)의 열을 숨긴다.
 * PC(md 이상)는 표, 모바일은 카드 목록이다. rowNo 를 주면 맨 앞에 번호(No)를 단다(쪽을 넘겨도 이어진다).
 */
/**
 * photos 를 주면(회원별 이력 모달) 좁은 표로 그린다: 사람 칸에 썸네일, 두 답을 한 칸에 위아래로, 생긴 방법은 배지만(창 안에서 옆으로 밀리지 않게).
 */
export function IntroHistoryTable({ items, hide, rowNo, photos }: { items: IntroHistoryRow[]; hide?: "member" | "target"; rowNo?: (index: number) => number; photos?: Record<number, GalleryPhoto[]> }) {
  const compact = photos !== undefined;
  // photos 를 주면(회원별 이력 모달) 이름 앞에 얼굴 사진 썸네일을 단다. 누르면 그 회원 사진을 모두 넘겨 본다.
  // 사진이 있으면 썸네일 아래 줄에 성별·이름을 둔다(한 줄에 모두 놓으면 칸이 넓어져 표가 옆으로 밀린다).
  const person = (id: number, name: string, gender: IntroHistoryRow["memberGender"], nameClass = "") => (
    photos ? (
      <span className="d-flex flex-column align-items-center gap-1 mw-100 text-center">
        <MemberPhotoPreview name={name} photos={photos[id] ?? []} />
        <span className="d-flex flex-wrap align-items-center justify-content-center gap-1 mw-100"><GenderBadge gender={gender} /><MemberNameLink id={id} name={name} className={`text-break ${nameClass}`} /></span>
      </span>
    ) : (
      <span className="d-inline-flex align-items-center gap-1"><GenderBadge gender={gender} /><MemberNameLink id={id} name={name} className={nameClass} /></span>
    )
  );

  return (
    <>
      <div className="table-responsive d-none d-md-block">
        <table className="table table-hover table-vcenter card-table">
          <thead>
            <tr>
              {rowNo ? <th className="w-1 text-center">No</th> : null}
              <th>일시</th>
              {hide !== "member" ? <th className={compact ? "text-center" : undefined}>받은 회원</th> : null}
              {hide !== "target" ? <th className={compact ? "text-center" : undefined}>상대</th> : null}
              {compact ? <th>답 (누가 → 누구에게)</th> : <><th>받은 회원의 답</th><th>상대의 답</th></>}
              <th>결과 <HintTip text={MATCH_HINT} /></th>
              <th>생긴 방법</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r, i) => (
              <tr key={r.id}>
                {rowNo ? <td className="text-secondary text-center">{rowNo(i)}</td> : null}
                <td className="text-secondary text-nowrap">{formatDateTime(r.createdAt)}</td>
                {hide !== "member" ? <td className={compact ? "text-center" : undefined}>{person(r.memberId, r.memberName, r.memberGender)}</td> : null}
                {hide !== "target" ? <td className={compact ? "text-center" : undefined}>{person(r.targetId, r.targetName, r.targetGender)}</td> : null}
                {compact ? (
                  <td>
                    {/* 회원별 이력: 이름으로 누가 누구에게 답했는지 밝힌다(받은 회원 → 상대, 상대 → 받은 회원) */}
                    <div className="adm-ih-answer"><span>{r.memberName} → {r.targetName}</span><div><ResponseBadge response={r.response} autoPass={r.autoPass} at={r.respondedAt} /></div></div>
                    <div className="adm-ih-answer mt-2">
                      <span>{r.targetName} → {r.memberName}</span>
                      <div>{r.reverseResponse === null ? <span className="text-secondary small">{reverseNone(r)}</span> : <ResponseBadge response={r.reverseResponse} autoPass={r.reverseAutoPass} at={r.reverseRespondedAt} />}</div>
                    </div>
                  </td>
                ) : (
                  <>
                    <td><ResponseBadge response={r.response} autoPass={r.autoPass} at={r.respondedAt} /></td>
                    <td><ResponseBadge response={r.reverseResponse} autoPass={r.reverseAutoPass} at={r.reverseRespondedAt} none={REVERSE_NONE} /></td>
                  </>
                )}
                <td><OutcomeBadges r={r} /></td>
                <td><HowBadge r={r} compact={compact} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 모바일: 한 건을 카드로. 두 사람을 나란히(왼쪽 받은 회원 → 오른쪽 상대) 두고 각자의 답을 이름 바로 아래에, 생긴 방법·결과는 맨 아래 배지로 */}
      <div className="list-group list-group-flush d-md-none">
        {items.map((r, i) => (
          <div key={r.id} className="list-group-item">
            <div className="d-flex justify-content-between gap-2 small">
              <span className="fw-bold">{rowNo ? `No.${rowNo(i)}` : ""}</span>
              <span>{formatDateTime(r.createdAt)}</span>
            </div>
            {compact ? (
              // 회원별 이력 모달: 두 사람 모두 사진·이름을 보여 주고, 상자 높이를 같게. 답은 이름으로 "누가 → 누구에게"를 밝힌다(PC 표와 같은 문구)
              <div className="adm-ih-pair adm-ih-pair-even">
                <div className="adm-ih-person">
                  {person(r.memberId, r.memberName, r.memberGender)}
                  <div className="adm-ih-to">{r.memberName} → {r.targetName}</div>
                  <ResponseBadge response={r.response} autoPass={r.autoPass} at={r.respondedAt} />
                </div>
                <i className="ti ti-arrows-left-right adm-ih-arrow" aria-hidden="true" />
                <div className="adm-ih-person">
                  {person(r.targetId, r.targetName, r.targetGender)}
                  <div className="adm-ih-to">{r.targetName} → {r.memberName}</div>
                  {r.reverseResponse === null ? <span className="text-secondary small">{reverseNone(r)}</span> : <ResponseBadge response={r.reverseResponse} autoPass={r.reverseAutoPass} at={r.reverseRespondedAt} />}
                </div>
              </div>
            ) : (
            <div className="adm-ih-pair">
              <div className="adm-ih-person">
                {hide !== "member" ? person(r.memberId, r.memberName, r.memberGender, "text-truncate") : <b>이 회원</b>}
                <div className="small mt-1">받은 회원의 답</div>
                <ResponseBadge response={r.response} autoPass={r.autoPass} at={r.respondedAt} />
              </div>
              <i className="ti ti-arrow-right adm-ih-arrow" aria-hidden="true" />
              <div className="adm-ih-person">
                {hide !== "target" ? person(r.targetId, r.targetName, r.targetGender, "text-truncate") : <b>이 회원</b>}
                <div className="small mt-1">상대의 답</div>
                <ResponseBadge response={r.reverseResponse} autoPass={r.reverseAutoPass} at={r.reverseRespondedAt} none={REVERSE_NONE} />
              </div>
            </div>
            )}
            <div className="d-flex flex-wrap gap-1 mt-2">
              <HowBadge r={r} compact />
              {r.matched || r.orderStatus !== null || r.returned ? <OutcomeBadges r={r} /> : null}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
