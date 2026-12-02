"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AdminBackButton } from "@/components/admin/AdminBackButton";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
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
  type LevelOption,
  type MemberStatus,
} from "@/domain/member-options";
import { PREF_FULL_RANGE, type MemberProfileForm } from "@/domain/member-profile-form";

const REASON_MAX = 500;

type Dialog = "approve" | "reject" | null;

/**
 * 회원 상세의 편집 영역. 프로필·선호 조건은 처음부터 바로 고칠 수 있는 입력칸이고, 맨 아래 버튼 줄이 상태에 따라 달라진다.
 * - 심사 대기: [목록으로] [저장 후 승인] [승인거절]    (승인은 선호 조건 최대 수가 필요하다)
 * - 거절된 회원: [목록으로] [저장 후 승인]
 * - 그 밖: [목록으로] [저장]                           (수정 권한이 있을 때)
 * 승인거절을 누르면 사유를 입력하는 모달이 뜨고, 사유는 회원 홈에 그대로 보인다.
 */
export function MemberDetailForm({
  memberId,
  name,
  initial,
  status,
  rejectReason,
  prefPickLimit,
  canEdit,
  canApprove,
}: {
  memberId:      number;
  name:          string;
  initial:       MemberProfileForm;
  status:        MemberStatus;
  rejectReason:  string;
  prefPickLimit: number;
  canEdit:       boolean;
  canApprove:    boolean;
}) {
  const router              = useRouter();
  const [form, setForm]     = useState<MemberProfileForm>(initial);
  const [limit, setLimit]   = useState("");
  const [reason, setReason] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string; ok: boolean } | null>(null);

  const reviewing = canApprove && (status === MEMBER_STATUS.PENDING || status === MEMBER_STATUS.REJECTED);
  const canReject = reviewing && status === MEMBER_STATUS.PENDING;

  const set = <K extends keyof MemberProfileForm>(key: K, value: MemberProfileForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  /** JSON 요청 하나. 실패하면 알림 모달을 띄우고 false. */
  async function call(url: string, method: string, body: unknown, failTitle: string): Promise<boolean> {
    try {
      const res  = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();

      if (!res.ok) {
        setNotice({ title: failTitle, message: json.message ?? "처리하지 못했어요. 다시 시도해 주세요.", ok: false });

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
      setNotice({ title: "저장했어요", message: "프로필과 선호 조건을 저장했어요.", ok: true });
      router.refresh();
    }

    setBusy(false);
  }

  /** 저장 후 승인. 수정 권한이 없으면 저장은 건너뛰고 승인만 한다. */
  async function approve() {
    setBusy(true);

    if ((!canEdit || (await saveProfile())) && (await call(`/api/admin/members/${memberId}/approve`, "POST", { limit: Number(limit) }, "승인할 수 없어요"))) {
      setDialog(null);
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
      router.refresh();
    } else {
      setDialog(null);
    }

    setBusy(false);
  }

  function askApprove() {
    const value = Number(limit);

    if (!Number.isInteger(value) || value < PREF_PICK_LIMIT.MIN || value > PREF_PICK_LIMIT.MAX) {
      setNotice({ title: "선호 조건 최대 수를 정해 주세요", message: `${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개 사이로 입력해 주세요.`, ok: false });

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
        open={dialog === "approve"}
        title={`${name}님을 ${canEdit ? "저장 후 " : ""}승인할까요?`}
        message={`선호 조건을 최대 ${limit}개까지 고를 수 있게 돼요.`}
        confirmText={busy ? "처리 중…" : "승인"}
        busy={busy}
        onConfirm={approve}
        onClose={() => setDialog(null)}
      />
      <AdminConfirm
        open={dialog === "reject"}
        danger
        title="가입을 거절할까요?"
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
        confirmText={busy ? "거절 중…" : "거절"}
        busy={busy || reason.trim() === ""}
        onConfirm={reject}
        onClose={() => setDialog(null)}
      />

      <Section title="프로필" icon="id">
        <ProfileFields form={form} set={set} disabled={!canEdit} />
      </Section>

      <Section title="선호 조건" icon="heart">
        <PrefFields form={form} set={set} disabled={!canEdit} />
      </Section>

      <Section title="가입 심사" icon="user-check">
        {status === MEMBER_STATUS.REJECTED ? (
          <div className="alert alert-warning">
            <div className="fw-bold mb-1">거절한 회원이에요</div>
            <div className="text-break" style={{ whiteSpace: "pre-wrap" }}>
              {rejectReason}
            </div>
          </div>
        ) : null}

        {reviewing ? (
          <FormField label="선호 조건 최대 수" hint={`승인할 때 정해요. 회원이 홈에서 고를 수 있는 선호 조건의 개수예요. ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개`}>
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
        ) : (
          <p className="mb-0">
            {status === MEMBER_STATUS.ACTIVE
              ? `승인 완료 · 선호 조건 최대 ${prefPickLimit}개`
              : status === MEMBER_STATUS.PENDING
                ? "심사 대기 중이에요. 승인 권한이 있는 관리자가 처리해요."
                : status === MEMBER_STATUS.REJECTED
                  ? "승인 권한이 있는 관리자가 다시 승인할 수 있어요."
                  : "정지된 회원이에요."}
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
            {canReject ? (
              <button type="button" className="btn btn-outline-danger" onClick={() => setDialog("reject")} disabled={busy}>
                승인거절
              </button>
            ) : null}
          </>
        ) : canEdit ? (
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? "저장 중…" : "저장"}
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

function ProfileFields({ form, set, disabled }: { form: MemberProfileForm; set: Setter; disabled: boolean }) {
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
      <Col><SelectInput label="학력" value={form.educationLevel} options={levels(EDUCATION_OPTIONS)} onChange={(v) => set("educationLevel", Number(v))} /></Col>
      <Col><SelectInput label="자산" value={form.assetLevel} options={levels(ASSET_OPTIONS)} onChange={(v) => set("assetLevel", Number(v))} /></Col>
      <Col><SelectInput label="연봉" value={form.incomeLevel} options={levels(INCOME_OPTIONS)} onChange={(v) => set("incomeLevel", Number(v))} /></Col>
      <Col><SelectInput label="자차" value={form.hasCar ? "yes" : "no"} options={yesNoOptions} onChange={(v) => set("hasCar", v === "yes")} /></Col>
      <Col><SelectInput label="자가" value={form.ownsHome ? "yes" : "no"} options={yesNoOptions} onChange={(v) => set("ownsHome", v === "yes")} /></Col>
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

function PrefFields({ form, set, disabled }: { form: MemberProfileForm; set: Setter; disabled: boolean }) {
  const { BIRTH_YEAR, HEIGHT } = PREF_FULL_RANGE;

  return (
    <fieldset disabled={disabled} className="row">
      <Col><TextInput label={`선호 출생연도 최소 (${BIRTH_YEAR.min} = 제한 없음)`} type="number" value={form.prefBirthYearMin} onChange={(v) => set("prefBirthYearMin", Number(v))} /></Col>
      <Col><TextInput label={`선호 출생연도 최대 (${BIRTH_YEAR.max} = 제한 없음)`} type="number" value={form.prefBirthYearMax} onChange={(v) => set("prefBirthYearMax", Number(v))} /></Col>
      <Col><TextInput label={`선호 키 최소 (${HEIGHT.min} = 제한 없음)`} type="number" value={form.prefHeightMin} onChange={(v) => set("prefHeightMin", Number(v))} /></Col>
      <Col><TextInput label={`선호 키 최대 (${HEIGHT.max} = 제한 없음)`} type="number" value={form.prefHeightMax} onChange={(v) => set("prefHeightMax", Number(v))} /></Col>
      <Col><SelectInput label="선호 흡연" value={form.prefSmoker} options={PREF_SMOKER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => set("prefSmoker", v)} /></Col>
      <Col><SelectInput label="선호 음주 상한" value={form.prefDrinkMax} options={plain(DRINK_FREQUENCY_OPTIONS)} onChange={(v) => set("prefDrinkMax", v)} /></Col>
      <Col><SelectInput label="선호 학력 최소" value={form.prefEducationMin} options={levels(EDUCATION_OPTIONS)} onChange={(v) => set("prefEducationMin", Number(v))} /></Col>
      <Col><SelectInput label="선호 학력 최대" value={form.prefEducationMax} options={levels(EDUCATION_OPTIONS)} onChange={(v) => set("prefEducationMax", Number(v))} /></Col>
      <Col><SelectInput label="선호 자산 최소" value={form.prefAssetMin} options={levels(ASSET_OPTIONS)} onChange={(v) => set("prefAssetMin", Number(v))} /></Col>
      <Col><SelectInput label="선호 자산 최대" value={form.prefAssetMax} options={levels(ASSET_OPTIONS)} onChange={(v) => set("prefAssetMax", Number(v))} /></Col>
      <Col><SelectInput label="선호 연봉 최소" value={form.prefIncomeMin} options={levels(INCOME_OPTIONS)} onChange={(v) => set("prefIncomeMin", Number(v))} /></Col>
      <Col><SelectInput label="선호 연봉 최대" value={form.prefIncomeMax} options={levels(INCOME_OPTIONS)} onChange={(v) => set("prefIncomeMax", Number(v))} /></Col>
      <Col wide>
        <Chips label="선호 지역" hint="고르지 않으면 상관없음" options={REGION_OPTIONS} value={form.prefRegions} onChange={(v) => set("prefRegions", v)} />
      </Col>
      <Col wide>
        <Chips label="선호 종교" hint="고르지 않으면 상관없음" options={RELIGION_OPTIONS} value={form.prefReligions} onChange={(v) => set("prefReligions", v)} />
      </Col>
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
    </fieldset>
  );
}
