import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDateTime } from "@/shared/lib/format-date";
import { ImpersonateButton } from "@/features/auth/components/ImpersonateButton";
import { PushTestButton } from "@/features/push/components/PushTestButton";
import { countPushSubscriptions } from "@/features/push/server/push-repository";
import { MemberDetailForm } from "@/features/member/components/MemberEditor";
import { MemberStatusBadge } from "@/features/member/components/MemberStatusBadge";
import { MatchTicketHoldBadge } from "@/features/payment/components/MatchTicketHoldBadge";
import { getMatchTicketHold } from "@/features/introduction/server/repository";
import { ProfilePhotoCarousel } from "@/features/member/components/PhotoGallery";
import { AdminPage, Section, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { MEMBER_STATUS, PHOTO_KIND } from "@/features/member/domain/member-options";
import type { MemberProfileForm } from "@/features/member/domain/member-profile-form";
import { GrantForm } from "@/features/payment/components/GrantForm";
import { GrantHistory } from "@/features/payment/components/GrantHistory";
import { IntroductionManager } from "@/features/introduction/components/IntroductionManager";
import { MemberScoreManager } from "@/features/introduction/components/MemberScoreManager";
import { listIntroductionsForAdmin } from "@/features/introduction/server/repository";
import { findMemberForAdmin } from "@/features/member/server/repository";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { getMatchTicketBalance, getQuota, listGrantsForMember, listPlans } from "@/features/payment/server/repository";
import { getMemberScore } from "@/features/introduction/server/score-repository";
import { canAccess, requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "회원 상세" };

export default function AdminMemberPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AdminPage title="회원 상세" breadcrumb={[{ label: "회원" }, { label: "회원 관리", href: "/admin/members" }, { label: "회원 상세" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <MemberDetail params={params} />
      </Suspense>
    </AdminPage>
  );
}

async function MemberDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage(ADMIN_PAGE.MEMBERS);

  const id     = Number((await params).id);
  const member = Number.isInteger(id) ? await findMemberForAdmin(id) : null;
  if (member === null) {
    notFound();
  }

  const p = member.profile;

  // 클라이언트 컴포넌트로 넘기므로 BigInt·Date 가 없는 값만 골라 보낸다.
  const form: MemberProfileForm = {
    name:             p.name,
    gender:           p.gender,
    birthYear:        p.birthYear,
    height:           p.height,
    job:              p.job,
    region:           p.region,
    regionDetail:     p.regionDetail,
    mbti:             p.mbti,
    isSmoker:         p.isSmoker,
    drinkFrequency:   p.drinkFrequency,
    religion:         p.religion,
    hobbies:          p.hobbies,
    educationLevel:   p.educationLevel,
    assetLevel:       p.assetLevel,
    incomeLevel:      p.incomeLevel,
    hasCar:           p.hasCar,
    ownsHome:         p.ownsHome,
    personality:      p.personality,
    charm:            p.charm,
    idealType:        p.idealType,
    prefBirthYearMin: p.prefBirthYearMin,
    prefBirthYearMax: p.prefBirthYearMax,
    prefHeightMin:    p.prefHeightMin,
    prefHeightMax:    p.prefHeightMax,
    prefRegions:      p.prefRegions,
    prefSmoker:       p.prefSmoker,
    prefDrinkMax:     p.prefDrinkMax,
    prefReligions:    p.prefReligions,
    prefEducationMin: p.prefEducationMin,
    prefEducationMax: p.prefEducationMax,
    prefAssetMin:     p.prefAssetMin,
    prefAssetMax:     p.prefAssetMax,
    prefIncomeMin:    p.prefIncomeMin,
    prefIncomeMax:    p.prefIncomeMax,
    prefCarRequired:  p.prefCarRequired,
    prefHomeRequired: p.prefHomeRequired,
  };

  const faces     = member.photos.filter((ph) => ph.kind === PHOTO_KIND.FACE);
  const styles    = member.photos.filter((ph) => ph.kind === PHOTO_KIND.STYLE);
  const idCards   = member.photos.filter((ph) => ph.kind === PHOTO_KIND.ID);
  const jobProofs = member.photos.filter((ph) => ph.kind === PHOTO_KIND.JOB);

  const quota = member.status === MEMBER_STATUS.ACTIVE ? await getQuota(member.id) : null;
  const hold  = await getMatchTicketHold(member.id);
  const push  = await countPushSubscriptions(member.id); // 알림을 켠 기기 수(테스트 알림)
  const pick  = await getPrefPickState(member.id);       // 중요 선호 조건(회원 홈·회원 목록 필터와 같은 판정). base = 가진 개수(member_accounts.pref_pick_limit)

  return (
    <div className="d-flex flex-column gap-3">
      <Section title={`${member.name} (#${member.id})`} icon="user">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <MemberStatusBadge status={member.status} />
          {member.rejoined ? <span className="badge bg-purple-lt">재가입</span> : null}
          <MatchTicketHoldBadge hold={hold} />
          <span className="text-secondary">
            {member.gender === "M" ? "남자" : "여자"} · {member.birthYear}년생 · {member.region} · {member.phone}
          </span>
          {member.status === MEMBER_STATUS.SUSPENDED || member.status === MEMBER_STATUS.WITHDRAWN ? null : (
            <span className="adm-head-actions">
              <PushTestButton memberId={member.id} devices={push} />
              <ImpersonateButton memberId={member.id} />
            </span>
          )}
        </div>
        {pick !== null && member.status !== MEMBER_STATUS.WITHDRAWN ? (
          <div className="mb-2">
            <span className="fw-bold">가진 중요 조건</span> {pick.base}개 <span className="text-secondary small">(아래 지급 → 중요 조건에서 바꿔요)</span>
          </div>
        ) : null}
        {pick !== null && member.status === MEMBER_STATUS.ACTIVE ? (
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <span className="fw-bold">고른 중요 조건</span>
            {!pick.paid ? (
              <span className="text-secondary">이용권 결제 전이라 아직 고르지 않았어요 (고를 수 있는 개수 {pick.base}개)</span>
            ) : (
              <>
                <span className={`badge ${pick.saved ? "bg-green-lt" : "bg-yellow-lt"}`}>{pick.saved ? `저장함 · ${pick.picks.length}개` : "저장 전"}</span>
                <span className="text-secondary small">{pick.saved ? `최대 ${pick.max}개` : "회원이 저장해야 소개할 수 있어요(0개 저장도 가능)"}</span>
                {pick.items.filter((item) => pick.picks.includes(item.key)).map((item) => (
                  <span key={item.key} className="badge bg-pink-lt">{item.label} · {item.value}</span>
                ))}
              </>
            )}
          </div>
        ) : null}
        <div className="d-flex flex-column gap-3">
          {/* 세 묶음을 같은 크기·같은 줄로 맞춘다. PC: 세 칸 나란히. 모바일: 프로필 사진 한 줄 전체, 신분증·직업 증명은 반씩 */}
          <div className="row g-3 adm-photo-cols">
            <div className="col-12 col-md-4">
              <div className="adm-photo-col-title">프로필 사진 <span className="text-secondary fw-normal">얼굴 → 스타일 · {faces.length + styles.length}장</span></div>
              <ProfilePhotoCarousel label="프로필 사진" photos={[...faces, ...styles]} />
            </div>
            <div className="col-6 col-md-4">
              <div className="adm-photo-col-title">신분증 <span className="text-secondary fw-normal">본인 확인용 · {idCards.length}장</span></div>
              <ProfilePhotoCarousel label="신분증" photos={idCards.map((ph) => ({ id: ph.id }))} />
            </div>
            <div className="col-6 col-md-4">
              <div className="adm-photo-col-title">직업 증명 <span className="text-secondary fw-normal">명함·재직 증명 · {jobProofs.length}장</span></div>
              <ProfilePhotoCarousel label="직업 증명" photos={jobProofs.map((ph) => ({ id: ph.id }))} />
            </div>
          </div>
        </div>
      </Section>

      {member.status === MEMBER_STATUS.PENDING && canAccess(admin, ADMIN_PAGE.PAYMENTS) ? (
        <Section title="이용권·매칭권 지급" icon="gift">
          <div className="row g-4">
            <div className="col-12 col-lg-5">
              <GrantForm plans={(await listPlans()).map((pl) => ({ id: pl.id, name: pl.name, profileCount: pl.profileCount, unlimited: pl.unlimited }))} memberIds={[member.id]} picks={pick?.base} />
            </div>
            <div className="col-12 col-lg-7">
              <div className="text-secondary small mb-1">지급 내역 (승인 뒤에 쓸 수 있어요)</div>
              <GrantHistory grants={await listGrantsForMember(member.id)} />
            </div>
          </div>
        </Section>
      ) : null}

      {quota !== null ? (
        <IntroductionManager
          memberId={member.id}
          quota={quota}
          introductions={await listIntroductionsForAdmin(member.id)}
          year={new Date().getFullYear()}
          canIntroduce={canAccess(admin, ADMIN_PAGE.INTRODUCE)}
          canOpenPicker={member.status === MEMBER_STATUS.ACTIVE && hold === null}
          memberName={member.name}
          balance={await getMatchTicketBalance(member.id)}
          grants={await listGrantsForMember(member.id)}
          plans={(await listPlans()).map((pl) => ({ id: pl.id, name: pl.name, profileCount: pl.profileCount, unlimited: pl.unlimited }))}
          canGrant={canAccess(admin, ADMIN_PAGE.PAYMENTS)}
          picks={pick?.base ?? 1}
        />
      ) : null}

      <MemberScoreManager memberId={member.id} score={await getMemberScore(member.id)} canEdit={canAccess(admin, ADMIN_PAGE.INTRODUCE)} />

      <MemberDetailForm
        memberId={member.id}
        name={member.name}
        initial={form}
        status={member.status}
        rejectReason={member.rejectReason}
        publicFields={member.profile.publicFields}
        suspendReason={member.suspendReason}
        suspendedAt={member.suspendedAt ? formatDateTime(member.suspendedAt) : null}
        reapplyMessage={member.reapplyMessage}
        reappliedAt={member.reappliedAt ? formatDateTime(member.reappliedAt) : null}
        canEdit={canAccess(admin, ADMIN_PAGE.MEMBER_EDIT)}
        canApprove={canAccess(admin, ADMIN_PAGE.MEMBER_APPROVE)}
        plans={(await listPlans()).map((pl) => ({ id: pl.id, name: pl.name, profileCount: pl.profileCount, unlimited: pl.unlimited }))}
        year={new Date().getFullYear()}
      />
    </div>
  );
}
