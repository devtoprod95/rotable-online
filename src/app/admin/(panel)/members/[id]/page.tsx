import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AdminPage, TableSkeleton } from "@/components/admin/ui";
import { ApproveForm } from "@/components/admin/ApproveForm";
import {
  ASSET_OPTIONS,
  EDUCATION_OPTIONS,
  INCOME_OPTIONS,
  MEMBER_STATUS,
  PHOTO_KIND,
  levelLabel,
  type LevelOption,
  type MemberStatus,
} from "@/domain/member-options";
import { findMemberForAdmin } from "@/server/repositories/member";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { canAccess, requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "회원 상세" };

export default function AdminMemberPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AdminPage
      title="회원 상세"
      pretitle="회원"
      actions={
        <Link href="/admin/members" className="btn">
          <i className="ti ti-arrow-left me-1" />
          목록
        </Link>
      }
    >
      <Suspense fallback={<TableSkeleton />}>
        <MemberDetail params={params} />
      </Suspense>
    </AdminPage>
  );
}

const yesNo = (value: boolean): string => (value ? "있어요" : "없어요");

/** 범위 선호 표시. 범위가 전체(DB 기본값)면 "상관없음". */
function rangeText(min: number, max: number, fullMin: number, fullMax: number, unit = ""): string {
  if (min <= fullMin && max >= fullMax) {
    return "상관없음";
  }

  return `${min <= fullMin ? "" : min + unit} ~ ${max >= fullMax ? "" : max + unit}`;
}

function levelRangeText(options: LevelOption[], min: number, max: number): string {
  const first = options[0].level;
  const last  = options[options.length - 1].level;

  return min <= first && max >= last ? "상관없음" : `${levelLabel(options, min)} ~ ${levelLabel(options, max)}`;
}

const listText = (value: string[]): string => (value.length > 0 ? value.join(", ") : "상관없음");

async function MemberDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage(ADMIN_PAGE.MEMBERS);

  const id     = Number((await params).id);
  const member = Number.isInteger(id) ? await findMemberForAdmin(id) : null;
  if (member === null) {
    notFound();
  }

  const p = member.profile;

  const about: [string, string][] = [
    ["휴대폰",     member.phone],
    ["성별·출생",  `${member.gender === "M" ? "남자" : "여자"} · ${member.birthYear}년생`],
    ["키",         `${p.height}cm`],
    ["직업",       p.job],
    ["거주지",     `${member.region} ${p.regionDetail}`],
    ["MBTI",       p.mbti],
    ["흡연",       p.isSmoker ? "흡연" : "비흡연"],
    ["음주",       p.drinkFrequency],
    ["종교",       p.religion],
    ["취미",       listText(p.hobbies)],
    ["학력",       levelLabel(EDUCATION_OPTIONS, p.educationLevel)],
    ["자산",       levelLabel(ASSET_OPTIONS, p.assetLevel)],
    ["연봉",       levelLabel(INCOME_OPTIONS, p.incomeLevel)],
    ["자차",       yesNo(p.hasCar)],
    ["자가",       yesNo(p.ownsHome)],
  ];

  const prefs: [string, string][] = [
    ["출생연도", rangeText(p.prefBirthYearMin, p.prefBirthYearMax, 1900, 2100, "년")],
    ["키",       rangeText(p.prefHeightMin, p.prefHeightMax, 100, 250, "cm")],
    ["지역",     listText(p.prefRegions)],
    ["흡연",     p.prefSmoker === "non_smoker" ? "비흡연자만" : "상관없음"],
    ["음주 상한", p.prefDrinkMax],
    ["종교",     listText(p.prefReligions)],
    ["학력",     levelRangeText(EDUCATION_OPTIONS, p.prefEducationMin, p.prefEducationMax)],
    ["자산",     levelRangeText(ASSET_OPTIONS, p.prefAssetMin, p.prefAssetMax)],
    ["연봉",     levelRangeText(INCOME_OPTIONS, p.prefIncomeMin, p.prefIncomeMax)],
    ["자차",     p.prefCarRequired ? "있는 분만" : "상관없음"],
    ["자가",     p.prefHomeRequired ? "있는 분만" : "상관없음"],
  ];

  const faces  = member.photos.filter((ph) => ph.kind === PHOTO_KIND.FACE);
  const styles = member.photos.filter((ph) => ph.kind === PHOTO_KIND.STYLE);
  const status = STATUS_TEXT[member.status];

  return (
    <div className="row row-cards">
      <div className="col-lg-8">
        <div className="d-flex flex-column gap-3">
          <Card title={`${member.name} #${member.id}`} badge={status}>
            <PhotoRow label="얼굴" photos={faces} />
            <PhotoRow label="스타일" photos={styles} />
          </Card>
          <Card title="프로필">
            <Datagrid rows={about} />
            <Text label="자기소개" value={p.intro} />
            <Text label="이상형" value={p.idealType} />
          </Card>
          <Card title="선호 조건">
            <Datagrid rows={prefs} />
          </Card>
        </div>
      </div>

      <div className="col-lg-4">
        {member.status === MEMBER_STATUS.PENDING && canAccess(admin, ADMIN_PAGE.MEMBER_APPROVE) ? (
          <ApproveForm memberId={member.id} name={member.name} />
        ) : (
          <Card title="승인 상태">
            <p className="mb-0">
              {member.status === MEMBER_STATUS.ACTIVE
                ? `승인 완료 · 선호 조건 최대 ${member.prefPickLimit}개`
                : member.status === MEMBER_STATUS.PENDING
                  ? "심사 대기 중이에요. 승인 권한이 있는 관리자가 처리해요."
                  : "정지된 회원이에요."}
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

const STATUS_TEXT: Record<MemberStatus, { label: string; color: string }> = {
  [MEMBER_STATUS.PENDING]:   { label: "심사 대기", color: "bg-yellow-lt" },
  [MEMBER_STATUS.ACTIVE]:    { label: "승인 완료", color: "bg-green-lt" },
  [MEMBER_STATUS.SUSPENDED]: { label: "정지",      color: "bg-red-lt" },
};

function Card({ title, badge, children }: { title: string; badge?: { label: string; color: string }; children: ReactNode }) {
  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">{title}</h3>
        {badge ? (
          <div className="card-actions">
            <span className={`badge ${badge.color}`}>{badge.label}</span>
          </div>
        ) : null}
      </div>
      <div className="card-body d-flex flex-column gap-3">{children}</div>
    </div>
  );
}

function Datagrid({ rows }: { rows: [string, string][] }) {
  return (
    <div className="datagrid">
      {rows.map(([label, value]) => (
        <div key={label} className="datagrid-item">
          <div className="datagrid-title">{label}</div>
          <div className="datagrid-content">{value}</div>
        </div>
      ))}
    </div>
  );
}

function Text({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-secondary small mb-1">{label}</div>
      <div className="bg-body-tertiary rounded p-3 text-break" style={{ whiteSpace: "pre-wrap" }}>
        {value}
      </div>
    </div>
  );
}

function PhotoRow({ label, photos }: { label: string; photos: { id: number }[] }) {
  return (
    <div>
      <div className="text-secondary small mb-1">{label}</div>
      <div className="d-flex flex-wrap gap-2">
        {photos.map((photo) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={photo.id} src={`/api/photos/${photo.id}`} alt={`${label} 사진`} className="adm-photo" />
        ))}
      </div>
    </div>
  );
}
