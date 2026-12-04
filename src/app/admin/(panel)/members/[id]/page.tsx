import { VISIBILITY_FIELDS } from "@/domain/profile-visibility";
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
import { PhotoGallery } from "@/components/admin/PhotoGallery";
import { AdminPage, Section, TableSkeleton } from "@/components/admin/ui";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { MEMBER_STATUS, PHOTO_KIND, type Gender } from "@/domain/member-options";
import { PREF_ITEMS } from "@/domain/pref-items";
import type { MemberProfileForm } from "@/domain/member-profile-form";
import { IntroductionManager } from "@/components/admin/IntroductionManager";
import { MemberScoreManager } from "@/components/admin/MemberScoreManager";
import { INTRO_PAGE_SIZE, listIntroCandidates, listIntroductionsForAdmin } from "@/server/repositories/introduction";
import { findMemberForAdmin } from "@/server/repositories/member";
import { getPaymentSettings, getQuota, listQuotaAdjustments } from "@/server/repositories/payment";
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
          {/* 소개 상대에게 보이는지(관리자는 공개 여부와 관계없이 모두 본다). 원본은 member_profiles.public_fields */}
          <span className="d-inline-flex flex-wrap gap-1" title="소개 상대에게 공개 여부">
            {VISIBILITY_FIELDS.map((field) => (
              <span key={field.key} className={`badge ${member.profile.publicFields.includes(field.key) ? "bg-green-lt" : "bg-secondary-lt"}`}>
                {field.label} {member.profile.publicFields.includes(field.key) ? "공개" : "비공개"}
              </span>
            ))}
          </span>
          {member.status === MEMBER_STATUS.SUSPENDED || member.status === MEMBER_STATUS.WITHDRAWN ? null : (
            <span className="ms-auto d-flex gap-2">
              <PushTestButton memberId={member.id} devices={push} />
              <ImpersonateButton memberId={member.id} />
            </span>
          )}
        </div>
        <div className="d-flex flex-column gap-3">
          <PhotoGallery label="얼굴 사진" photos={faces} />
          <PhotoGallery label="스타일 사진" photos={styles} />
          <PhotoGallery label="신분증 (본인 확인용)" photos={idCards} />
          <PhotoGallery label="직업 증명 (명함·재직 증명 등)" photos={jobProofs} />
        </div>
      </Section>

      {member.status === MEMBER_STATUS.ACTIVE ? (
        <Section title="회원이 고른 중요 선호 조건" icon="list-check">
          {member.prefPicks.length === 0 ? (
            <p className="mb-0 text-secondary">아직 고르지 않았어요. 이용권 결제가 확인되면 기본 {member.prefPickLimit}개(이용권과 함께 추가하면 최대 6개) 안에서 회원이 직접 골라요.</p>
          ) : (
            <div className="d-flex flex-wrap gap-2">
              {PREF_ITEMS.filter((item) => member.prefPicks.includes(item.key)).map((item) => (
                <span key={item.key} className="adm-chip">
                  <i className="ti ti-check" />
                  {item.label}
                </span>
              ))}
            </div>
          )}
        </Section>
      ) : null}

      {quota !== null ? (
        <IntroductionManager
          memberId={member.id}
          quota={quota}
          introductions={await listIntroductionsForAdmin(member.id)}
          candidateList={canAccess(admin, ADMIN_PAGE.INTRODUCE) ? await listIntroCandidates(member.id, p.gender as Gender, quota.remaining) : { seekerPicks: [], recommended: [], candidates: [], total: 0, page: 1, pageSize: INTRO_PAGE_SIZE }}
          adjustments={await listQuotaAdjustments(member.id)}
          year={new Date().getFullYear()}
          canIntroduce={canAccess(admin, ADMIN_PAGE.INTRODUCE)}
        />
      ) : null}

      <MemberScoreManager memberId={member.id} score={await getMemberScore(member.id)} canEdit={canAccess(admin, ADMIN_PAGE.INTRODUCE)} />

      <MemberDetailForm
        memberId={member.id}
        name={member.name}
        initial={form}
        status={member.status}
        rejectReason={member.rejectReason}
        suspendReason={member.suspendReason}
        suspendedAt={member.suspendedAt ? formatDateTime(member.suspendedAt) : null}
        reapplyMessage={member.reapplyMessage}
        reappliedAt={member.reappliedAt ? formatDateTime(member.reappliedAt) : null}
        prefPickLimit={member.prefPickLimit}
        canEdit={canAccess(admin, ADMIN_PAGE.MEMBER_EDIT)}
        canApprove={canAccess(admin, ADMIN_PAGE.MEMBER_APPROVE)}
        openEventDefault={(await getPaymentSettings()).openEventEnabled}
        year={new Date().getFullYear()}
      />
    </div>
  );
}
