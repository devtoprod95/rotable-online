import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format-date";
import { ImpersonateButton } from "@/components/admin/ImpersonateButton";
import { PushTestButton } from "@/components/admin/PushTestButton";
import { countPushSubscriptions } from "@/server/repositories/push";
import { MemberDetailForm } from "@/components/admin/MemberEditor";
import { MemberStatusBadge } from "@/components/admin/MemberStatusBadge";
import { MatchTicketHoldBadge } from "@/components/admin/MatchTicketHoldBadge";
import { getMatchTicketHold } from "@/server/repositories/introduction";
import { PhotoGallery, ProfilePhotoCarousel } from "@/components/admin/PhotoGallery";
import { AdminPage, Section, TableSkeleton } from "@/components/admin/ui";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { MEMBER_STATUS, PHOTO_KIND } from "@/domain/member-options";
import type { MemberProfileForm } from "@/domain/member-profile-form";
import { GrantForm } from "@/components/admin/GrantForm";
import { GrantHistory } from "@/components/admin/GrantHistory";
import { IntroductionManager } from "@/components/admin/IntroductionManager";
import { MemberScoreManager } from "@/components/admin/MemberScoreManager";
import { listIntroductionsForAdmin } from "@/server/repositories/introduction";
import { findMemberForAdmin } from "@/server/repositories/member";
import { getMatchTicketBalance, getPaymentSettings, getQuota, listGrantsForMember, listPlans } from "@/server/repositories/payment";
import { getMemberScore } from "@/server/repositories/score";
import { canAccess, requireAdminPage } from "@/server/services/admin-session";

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
    intro:            p.intro,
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

  return (
    <div className="d-flex flex-column gap-3">
      <Section title={`${member.name} (#${member.id})`} icon="user">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <MemberStatusBadge status={member.status} />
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
        <div className="d-flex flex-column gap-3">
          <ProfilePhotoCarousel label="프로필 사진" photos={[...faces, ...styles]} />
          <PhotoGallery label="신분증 (본인 확인용)" photos={idCards} />
          <PhotoGallery label="직업 증명 (명함·재직 증명 등)" photos={jobProofs} />
        </div>
      </Section>

      {member.status === MEMBER_STATUS.PENDING && canAccess(admin, ADMIN_PAGE.PAYMENTS) ? (
        <Section title="이용권·매칭권 지급" icon="gift">
          <div className="row g-4">
            <div className="col-12 col-lg-5">
              <GrantForm plans={(await listPlans()).map((pl) => ({ id: pl.id, name: pl.name, profileCount: pl.profileCount }))} memberIds={[member.id]} />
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
          plans={(await listPlans()).map((pl) => ({ id: pl.id, name: pl.name, profileCount: pl.profileCount }))}
          canGrant={canAccess(admin, ADMIN_PAGE.PAYMENTS)}
          prefBase={member.prefPickLimit}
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
        prefPickLimit={member.prefPickLimit}
        canEdit={canAccess(admin, ADMIN_PAGE.MEMBER_EDIT)}
        canApprove={canAccess(admin, ADMIN_PAGE.MEMBER_APPROVE)}
        openEventDefault={(await getPaymentSettings()).openEventEnabled}
        plans={(await listPlans()).map((pl) => ({ id: pl.id, name: pl.name, profileCount: pl.profileCount }))}
        year={new Date().getFullYear()}
      />
    </div>
  );
}
