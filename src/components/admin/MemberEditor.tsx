"use client";

import type { VisibilityKey } from "@/domain/profile-visibility";
import { adminFetch } from "@/lib/admin-fetch";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AdminBackButton } from "@/components/admin/AdminBackButton";
import { AdminRangeSlider, type AdminRange } from "@/components/admin/AdminRangeSlider";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { ApproveGrantFields, approveGrantPayload, EMPTY_APPROVE_GRANT, type ApproveGrant } from "@/components/admin/ApproveGrantFields";
import type { GrantPlan } from "@/components/admin/GrantForm";
import { ActionBar, FormField, Section } from "@/components/admin/ui";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  INCOME_OPTIONS,
  LIMITS,
  MBTI_OPTIONS,
  MEMBER_STATUS,
  PREF_PICK_LIMIT,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  levelLabel,
  type LevelOption,
  type MemberStatus,
} from "@/domain/member-options";
import { PREF_FULL_RANGE, type MemberProfileForm } from "@/domain/member-profile-form";

const REASON_MAX = 500;

type Dialog = "save" | "approve" | "reject" | "rejectFinal" | null;

/**
 * 회원 상세의 편집 영역. 프로필·선호 조건은 처음부터 바로 고칠 수 있는 입력칸이고, 맨 아래 버튼 줄이 상태에 따라 달라진다.
 * - 심사 대기: [목록으로] [저장 후 승인] [승인 거절]   (승인은 선호 조건 최대 수가 필요하다)
 * - 승인 거절된 회원: [목록으로]                       (저장·승인 버튼 없음, 입력칸은 잠긴다. 회원이 다시 승인을 요청하면 심사 대기로 돌아온다)
 * - 그 밖: [목록으로] [저장]                           (수정 권한이 있을 때)
 * 승인 거절을 누르면 사유를 입력하는 모달이 뜨고, 사유는 회원 홈에 그대로 보인다.
 */
export function MemberDetailForm({
  memberId,
  name,
  initial,
  status,
  rejectReason,
  publicFields,
  suspendReason,
  suspendedAt,
  reapplyMessage,
  reappliedAt,
  prefPickLimit,
  canEdit,
  canApprove,
  openEventDefault,
  plans,
  year,
}: {
  memberId:         number;
  name:             string;
  initial:          MemberProfileForm;
  status:           MemberStatus;
  rejectReason:     string;
  publicFields:     string[];      // 소개 상대에게 공개한 항목(profile-visibility.ts). 관리자는 공개 여부와 관계없이 값을 본다
  suspendReason:    string;        // 정지 사유(정지일 때만 의미)
  suspendedAt:      string | null; // 정지한 시각(표시용 문자열)
  reapplyMessage:   string;
  reappliedAt:      string | null; // 재승인을 요청한 시각(표시용 문자열)
  prefPickLimit:    number;
  canEdit:          boolean;
  canApprove:       boolean;
  plans:            GrantPlan[];   // 승인과 함께 지급할 이용권 목록
  openEventDefault: boolean; // 승인 화면의 "오픈 기념 이벤트 적용" 처음 값(결제 설정의 기본값)
  year:             number; // 선호 나이 ↔ 출생연도 변환에 쓰는 올해(서버가 요청 시점에 계산해 넘긴다)
}) {
  const router                  = useRouter();
  const [form, setForm]           = useState<MemberProfileForm>(initial);
  const [limit, setLimit]         = useState(String(PREF_PICK_LIMIT.DEFAULT));
  const [openEvent, setOpenEvent] = useState(openEventDefault); // 이 회원에게 오픈 기념 이벤트(첫 이용권 무료)를 적용할지
  const [reason, setReason]       = useState("");
  const [grant, setGrant]         = useState<ApproveGrant>(EMPTY_APPROVE_GRANT); // 승인과 함께 지급할 이용권·매칭권
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string; ok: boolean } | null>(null);

  const grantPayload = approveGrantPayload(grant);
  const grantSummary = grantPayload === null ? "없음" : [grantPayload.planId === undefined ? "" : `이용권 ${plans.find((p) => p.id === grantPayload.planId)?.name ?? ""}${grantPayload.pickCount ? ` + 선호 조건 ${grantPayload.pickCount}개` : ""}`, grantPayload.matchQuantity === undefined ? "" : `매칭권 ${grantPayload.matchQuantity}장`].filter(Boolean).join(" · ") + ` (${grantPayload.reason})`;
  const reviewing = canApprove && status === MEMBER_STATUS.PENDING;
  const canSave   = canEdit && status !== MEMBER_STATUS.REJECTED; // 승인 거절된 회원은 고치지 않는다(회원이 다시 요청할 때까지 그대로 둔다)

  const set = <K extends keyof MemberProfileForm>(key: K, value: MemberProfileForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  /** JSON 요청 하나. 실패하면 알림 모달을 띄우고 false. */
  async function call(url: string, method: string, body: unknown, failTitle: string): Promise<boolean> {
    try {
      const res  = await adminFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => null); // 서버가 JSON 이 아닌 오류를 돌려줘도 아래에서 안내한다

      if (!res.ok) {
        setNotice({ title: failTitle, message: json?.message ?? `서버에서 오류가 났어요. (${res.status}) 잠시 후 다시 시도해 주세요.`, ok: false });

        return false;
      }

      return true;
    } catch {
      setNotice({ title: failTitle, message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });

      return false;
    }
  }

  const saveProfile = (): Promise<boolean> => call(`/api/admin/members/${memberId}`, "PUT", form, "저장할 수 없어요");

  async function save() {
    setBusy(true);

    if (await saveProfile()) {
      setDialog(null);
      setNotice({ title: "저장했어요", message: "프로필과 선호 조건을 저장했어요.", ok: true });
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  /** 저장 후 승인. 수정 권한이 없으면 저장은 건너뛰고 승인만 한다. */
  async function approve() {
    setBusy(true);

    if ((!canEdit || (await saveProfile())) && (await call(`/api/admin/members/${memberId}/approve`, "POST", { limit: Number(limit), openEvent, grant: approveGrantPayload(grant) ?? undefined }, "승인할 수 없어요"))) {
      setDialog(null);
      setNotice({ title: "승인되었습니다.", message: openEvent ? `오픈 기념 이벤트로 첫 이용권(선호 조건 기본 ${limit}개 포함)을 무료로 지급했어요. 이미 이용권을 받은 적이 있으면 지급하지 않아요.` : `이용권에 선호 조건 기본 ${limit}개가 포함돼요. 회원이 이용권을 결제하면 소개가 시작돼요.`, ok: true });
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  async function reject() {
    setBusy(true);

    if (await call(`/api/admin/members/${memberId}/reject`, "POST", { reason }, "거절할 수 없어요")) {
      setDialog(null);
      setReason("");
      setNotice({ title: "승인이 거절되었습니다.", message: "입력한 사유가 회원 화면에 보여요.", ok: true });
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  function askApprove() {
    const value = Number(limit);

    if (!Number.isInteger(value) || value < PREF_PICK_LIMIT.MIN || value > PREF_PICK_LIMIT.MAX) {
      setNotice({ title: "선호 조건 기본 개수를 정해 주세요", message: `${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개 사이로 입력해 주세요.`, ok: false });

      return;
    }

    setDialog("approve");
  }

  return (
    <>
      <AdminAlert
        open={notice !== null}
        tone={notice?.ok ? "success" : "danger"}
        title={notice?.title ?? ""}
        message={notice?.message}
        onClose={() => setNotice(null)}
      />
      <AdminConfirm
        open={dialog === "save"}
        title="프로필과 선호 조건을 저장할까요?"
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={save}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "approve"}
        title={`${name}님을 ${canEdit ? "저장 후 " : ""}승인할까요?`}
        message={`이용권에 선호 조건 기본 ${limit}개가 포함돼요. 함께 지급: ${grantSummary}. 오픈 기념 이벤트: ${openEvent ? "적용(첫 이용권 무료 지급)" : "적용 안 함"}`}
        confirmText={busy ? "처리 중…" : "승인"}
        busy={busy}
        onConfirm={approve}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "reject"}
        danger
        title="승인을 거절할까요?"
        message={
          <div className="text-start">
            <div className="mb-2">입력한 사유가 회원 홈 화면에 그대로 보여요. 무엇을 보완하면 되는지 적어 주세요.</div>
            <textarea
              rows={4}
              value={reason}
              maxLength={REASON_MAX}
              autoFocus
              placeholder="거절 사유"
              onChange={(e) => setReason(e.target.value)}
              className="form-control"
            />
            <div className="form-hint mt-1">{reason.length} / {REASON_MAX}자</div>
          </div>
        }
        confirmText="다음"
        busy={reason.trim() === ""}
        onConfirm={() => setDialog("rejectFinal")}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "rejectFinal"}
        danger
        title="정말 거절하시겠습니까?"
        message={
          <div className="text-start">
            <div className="mb-2">거절하면 아래 사유가 {name}님 화면에 그대로 보여요.</div>
            <div className="bg-body-tertiary rounded p-2 text-break" style={{ whiteSpace: "pre-wrap" }}>
              {reason.trim()}
            </div>
          </div>
        }
        confirmText={busy ? "거절 중…" : "거절"}
        busy={busy}
        onConfirm={reject}
        onClose={() => setDialog("reject")}
      />

      <Section title="프로필" icon="id">
        <ProfileFields form={form} set={set} disabled={!canSave} publicFields={publicFields} />
      </Section>

      <Section title="선호 조건" icon="heart">
        <PrefFields form={form} set={set} disabled={!canSave} year={year} />
      </Section>

      <Section title="가입 심사" icon="user-check">
        {reappliedAt !== null && status === MEMBER_STATUS.PENDING ? (
          <div className="alert alert-info">
            <div className="fw-bold mb-1">다시 승인을 요청한 회원이에요 ({reappliedAt})</div>
            <div className="small text-secondary">회원이 남긴 말</div>
            <div className="text-break mb-2" style={{ whiteSpace: "pre-wrap" }}>
              {reapplyMessage}
            </div>
            <div className="small text-secondary">이전 거절 사유</div>
            <div className="text-break" style={{ whiteSpace: "pre-wrap" }}>
              {rejectReason}
            </div>
          </div>
        ) : null}

        {status === MEMBER_STATUS.REJECTED ? (
          <div className="alert alert-warning">
            <div className="fw-bold mb-1">승인을 거절한 회원이에요</div>
            <div className="text-break" style={{ whiteSpace: "pre-wrap" }}>
              {rejectReason}
            </div>
            <div className="small text-secondary mt-2">회원이 보완한 내용을 적어 다시 승인을 요청하면 심사 대기로 돌아와요.</div>
          </div>
        ) : null}

        {reviewing ? (
          <FormField label="선호 조건 기본 개수" hint={`승인할 때 정해요. 이용권에 포함되는 개수예요(기본 ${PREF_PICK_LIMIT.DEFAULT}개). 더 고르려면 회원이 이용권을 살 때 개당 추가 결제해요(최대 ${PREF_PICK_LIMIT.MAX}개).`}>
            <input
              type="number"
              inputMode="numeric"
              min={PREF_PICK_LIMIT.MIN}
              max={PREF_PICK_LIMIT.MAX}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="form-control"
            />
          </FormField>
        ) : null}
        {reviewing ? (
          <FormField label="오픈 기념 이벤트" hint="켜면 승인할 때 첫 이용권(Basic, 선호 조건 기본 개수 포함)을 0원 결제 완료로 지급해요. 이미 이용권을 받은 적이 있는 회원에게는 지급하지 않아요.">
            <label className="form-check form-switch mb-0">
              <input type="checkbox" className="form-check-input" checked={openEvent} onChange={(e) => setOpenEvent(e.target.checked)} />
              <span className="form-check-label">{openEvent ? "이 회원에게 적용" : "적용 안 함"}</span>
            </label>
          </FormField>
        ) : null}
        {reviewing ? <ApproveGrantFields plans={plans} value={grant} onChange={setGrant} /> : null}
        {reviewing ? null : (
          <p className="mb-0">
            {status === MEMBER_STATUS.ACTIVE
              ? `승인 완료 · 선호 조건 기본 ${prefPickLimit}개`
              : status === MEMBER_STATUS.PENDING
                ? "심사 대기 중이에요. 승인 권한이 있는 관리자가 처리해요."
                : status === MEMBER_STATUS.REJECTED
                  ? "회원이 다시 요청하면 심사할 수 있어요."
                  : `정지된 회원이에요.${suspendedAt ? ` (${suspendedAt})` : ""}${suspendReason ? ` 사유: ${suspendReason}` : ""}`}
          </p>
        )}
      </Section>

      <ActionBar>
        <AdminBackButton fallbackHref="/admin/members" label="목록으로" />
        {reviewing ? (
          <>
            <button type="button" className="btn btn-primary" onClick={askApprove} disabled={busy}>
              {canEdit ? "저장 후 승인" : "승인"}
            </button>
            <button type="button" className="btn btn-outline-danger" onClick={() => setDialog("reject")} disabled={busy}>
              승인 거절
            </button>
          </>
        ) : canSave ? (
          <button type="button" className="btn btn-primary" onClick={() => setDialog("save")} disabled={busy}>
            저장
          </button>
        ) : null}
      </ActionBar>
    </>
  );
}

// ───────────────────────── 수정 ─────────────────────────

type Setter = <K extends keyof MemberProfileForm>(key: K, value: MemberProfileForm[K]) => void;

function Col({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={wide ? "col-12" : "col-12 col-md-6"}>{children}</div>;
}

function TextInput({ label, value, onChange, max, type = "text" }: { label: string; value: string | number; onChange: (v: string) => void; max?: number; type?: string }) {
  return (
    <FormField label={label}>
      <input type={type} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} className="form-control" />
    </FormField>
  );
}

function SelectInput({ label, value, onChange, options }: { label: string; value: string | number; onChange: (v: string) => void; options: { value: string | number; label: string }[] }) {
  return (
    <FormField label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="form-select">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

const plain  = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
const levels = (options: LevelOption[]) => options.map((o) => ({ value: o.level, label: o.label }));
const yesNoOptions = [
  { value: "yes", label: "있어요" },
  { value: "no",  label: "없어요" },
];

/** 여러 개 고르는 칩(체크박스). max 를 넘으면 더 고를 수 없다. */
function Chips({ label, hint, options, value, onChange, max }: { label: string; hint?: string; options: readonly string[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return (
    <FormField label={label} hint={hint}>
      <div className="form-selectgroup">
        {options.map((o) => {
          const checked = value.includes(o);

          return (
            <label key={o} className="form-selectgroup-item">
              <input
                type="checkbox"
                className="form-selectgroup-input"
                checked={checked}
                disabled={!checked && max !== undefined && value.length >= max}
                onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((v) => v !== o))}
              />
              <span className="form-selectgroup-label">{o}</span>
            </label>
          );
        })}
      </div>
    </FormField>
  );
}

/** 학력·연봉 등 공개 설정 항목의 라벨 뒤에 소개 상대에게 보이는지 붙인다. */
const withVisibility = (label: string, key: VisibilityKey, publicFields: string[]): string => `${label} · ${publicFields.includes(key) ? "상대에게 공개" : "비공개"}`;

function ProfileFields({ form, set, disabled, publicFields }: { form: MemberProfileForm; set: Setter; disabled: boolean; publicFields: string[] }) {
  return (
    <fieldset disabled={disabled} className="row">
      <Col><TextInput label="이름" value={form.name} max={LIMITS.NAME_MAX} onChange={(v) => set("name", v)} /></Col>
      <Col><SelectInput label="성별" value={form.gender} options={GENDER_OPTIONS.map((g) => ({ value: g.value, label: g.label }))} onChange={(v) => set("gender", v)} /></Col>
      <Col><TextInput label="출생연도" type="number" value={form.birthYear} onChange={(v) => set("birthYear", Number(v))} /></Col>
      <Col><TextInput label="키(cm)" type="number" value={form.height} onChange={(v) => set("height", Number(v))} /></Col>
      <Col><TextInput label="직업" value={form.job} max={LIMITS.JOB_MAX} onChange={(v) => set("job", v)} /></Col>
      <Col><SelectInput label="MBTI" value={form.mbti} options={plain(MBTI_OPTIONS)} onChange={(v) => set("mbti", v)} /></Col>
      <Col><SelectInput label="거주 지역(시·도)" value={form.region} options={plain(REGION_OPTIONS)} onChange={(v) => set("region", v)} /></Col>
      <Col><TextInput label="구·동" value={form.regionDetail} max={LIMITS.REGION_DETAIL_MAX} onChange={(v) => set("regionDetail", v)} /></Col>
      <Col><SelectInput label="흡연" value={form.isSmoker ? "yes" : "no"} options={[{ value: "no", label: "비흡연" }, { value: "yes", label: "흡연" }]} onChange={(v) => set("isSmoker", v === "yes")} /></Col>
      <Col><SelectInput label="음주" value={form.drinkFrequency} options={plain(DRINK_FREQUENCY_OPTIONS)} onChange={(v) => set("drinkFrequency", v)} /></Col>
      <Col><SelectInput label="종교" value={form.religion} options={plain(RELIGION_OPTIONS)} onChange={(v) => set("religion", v)} /></Col>
      <Col><SelectInput label={withVisibility("학력", "education", publicFields)} value={form.educationLevel} options={levels(EDUCATION_OPTIONS)} onChange={(v) => set("educationLevel", Number(v))} /></Col>
      <Col><SelectInput label={withVisibility("자산", "asset", publicFields)} value={form.assetLevel} options={levels(ASSET_OPTIONS)} onChange={(v) => set("assetLevel", Number(v))} /></Col>
      <Col><SelectInput label={withVisibility("연봉", "income", publicFields)} value={form.incomeLevel} options={levels(INCOME_OPTIONS)} onChange={(v) => set("incomeLevel", Number(v))} /></Col>
      <Col><SelectInput label={withVisibility("자차", "car", publicFields)} value={form.hasCar ? "yes" : "no"} options={yesNoOptions} onChange={(v) => set("hasCar", v === "yes")} /></Col>
      <Col><SelectInput label={withVisibility("자가", "home", publicFields)} value={form.ownsHome ? "yes" : "no"} options={yesNoOptions} onChange={(v) => set("ownsHome", v === "yes")} /></Col>
      <Col wide>
        <Chips label="취미" hint={`1~${LIMITS.HOBBY_MAX_COUNT}개`} options={HOBBY_OPTIONS} value={form.hobbies} max={LIMITS.HOBBY_MAX_COUNT} onChange={(v) => set("hobbies", v)} />
      </Col>
      <Col wide>
        <FormField label="자기소개" hint={`${LIMITS.TEXT_MIN}~${LIMITS.TEXT_MAX}자`}>
          <textarea rows={5} value={form.intro} maxLength={LIMITS.TEXT_MAX} onChange={(e) => set("intro", e.target.value)} className="form-control" />
        </FormField>
      </Col>
      <Col wide>
        <FormField label="이상형" hint={`${LIMITS.TEXT_MIN}~${LIMITS.TEXT_MAX}자`}>
          <textarea rows={4} value={form.idealType} maxLength={LIMITS.TEXT_MAX} onChange={(e) => set("idealType", e.target.value)} className="form-control" />
        </FormField>
      </Col>
    </fieldset>
  );
}

/** 선호 나이는 출생연도 범위로 저장되어 있어, 화면에서는 가입 때와 같이 나이 슬라이더로 다룬다(나이 = 올해 - 출생연도). */
function PrefFields({ form, set, disabled, year }: { form: MemberProfileForm; set: Setter; disabled: boolean; year: number }) {
  const { BIRTH_YEAR, HEIGHT } = PREF_FULL_RANGE;

  const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

  // 저장값 -> 슬라이더 값. 범위 전체(제한 없음)는 슬라이더의 양 끝이다.
  const age: AdminRange    = [
    form.prefBirthYearMax >= BIRTH_YEAR.max ? LIMITS.PREF_AGE_MIN : clamp(year - form.prefBirthYearMax, LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX),
    form.prefBirthYearMin <= BIRTH_YEAR.min ? LIMITS.PREF_AGE_MAX : clamp(year - form.prefBirthYearMin, LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX),
  ];
  const height: AdminRange = [clamp(form.prefHeightMin, LIMITS.PREF_HEIGHT_MIN, LIMITS.PREF_HEIGHT_MAX), clamp(form.prefHeightMax, LIMITS.PREF_HEIGHT_MIN, LIMITS.PREF_HEIGHT_MAX)];

  const levelOf = (options: LevelOption[]) => ({ min: options[0].level, max: options[options.length - 1].level });
  const ed      = levelOf(EDUCATION_OPTIONS);
  const asset   = levelOf(ASSET_OPTIONS);
  const income  = levelOf(INCOME_OPTIONS);

  return (
    <fieldset disabled={disabled}>
      <AdminRangeSlider
        label="상대의 나이"
        min={LIMITS.PREF_AGE_MIN}
        max={LIMITS.PREF_AGE_MAX}
        unit="세"
        value={age}
        defaultRange={[25, 35]}
        onChange={([lo, hi]) => {
          set("prefBirthYearMin", hi >= LIMITS.PREF_AGE_MAX ? BIRTH_YEAR.min : year - hi);
          set("prefBirthYearMax", lo <= LIMITS.PREF_AGE_MIN ? BIRTH_YEAR.max : year - lo);
        }}
      />
      <Chips label="선호 지역" hint="고르지 않으면 상관없음" options={REGION_OPTIONS} value={form.prefRegions} onChange={(v) => set("prefRegions", v)} />
      <AdminRangeSlider
        label="상대의 키"
        min={LIMITS.PREF_HEIGHT_MIN}
        max={LIMITS.PREF_HEIGHT_MAX}
        unit="cm"
        value={height}
        defaultRange={[160, 180]}
        onChange={([lo, hi]) => {
          set("prefHeightMin", lo <= LIMITS.PREF_HEIGHT_MIN ? HEIGHT.min : lo);
          set("prefHeightMax", hi >= LIMITS.PREF_HEIGHT_MAX ? HEIGHT.max : hi);
        }}
      />
      <div className="row">
        <Col><SelectInput label="선호 흡연" value={form.prefSmoker} options={PREF_SMOKER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => set("prefSmoker", v)} /></Col>
        <Col><SelectInput label="선호 음주 상한" value={form.prefDrinkMax} options={plain(DRINK_FREQUENCY_OPTIONS)} onChange={(v) => set("prefDrinkMax", v)} /></Col>
      </div>
      <Chips label="선호 종교" hint="고르지 않으면 상관없음" options={RELIGION_OPTIONS} value={form.prefReligions} onChange={(v) => set("prefReligions", v)} />
      <AdminRangeSlider
        label="상대의 학력"
        min={ed.min}
        max={ed.max}
        format={(n) => levelLabel(EDUCATION_OPTIONS, n)}
        value={[form.prefEducationMin, form.prefEducationMax]}
        defaultRange={[3, 4]}
        onChange={([lo, hi]) => {
          set("prefEducationMin", lo);
          set("prefEducationMax", hi);
        }}
      />
      <AdminRangeSlider
        label="상대의 연봉"
        min={income.min}
        max={income.max}
        format={(n) => levelLabel(INCOME_OPTIONS, n)}
        value={[form.prefIncomeMin, form.prefIncomeMax]}
        defaultRange={[2, 5]}
        onChange={([lo, hi]) => {
          set("prefIncomeMin", lo);
          set("prefIncomeMax", hi);
        }}
      />
      <AdminRangeSlider
        label="상대의 자산 규모"
        min={asset.min}
        max={asset.max}
        format={(n) => levelLabel(ASSET_OPTIONS, n)}
        value={[form.prefAssetMin, form.prefAssetMax]}
        defaultRange={[2, 5]}
        onChange={([lo, hi]) => {
          set("prefAssetMin", lo);
          set("prefAssetMax", hi);
        }}
      />
      <div className="row">
        <Col>
          <label className="form-check form-switch">
            <input type="checkbox" className="form-check-input" checked={form.prefCarRequired} onChange={(e) => set("prefCarRequired", e.target.checked)} />
            <span className="form-check-label">자차 있는 분만</span>
          </label>
        </Col>
        <Col>
          <label className="form-check form-switch">
            <input type="checkbox" className="form-check-input" checked={form.prefHomeRequired} onChange={(e) => set("prefHomeRequired", e.target.checked)} />
            <span className="form-check-label">자가 있는 분만</span>
          </label>
        </Col>
      </div>
    </fieldset>
  );
}
