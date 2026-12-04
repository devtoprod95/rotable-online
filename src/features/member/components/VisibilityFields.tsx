import { chipClass } from "@/shared/components/form-ui";
import { VISIBILITY_FIELDS, VISIBILITY_GUIDE } from "@/features/member/domain/profile-visibility";

/**
 * 학력·연봉·자산 규모·자차·자가를 소개 상대에게 공개할지 항목마다 고르는 체크 목록(name="publicFields"). 기본은 모두 비공개.
 * 가입·다시 등록 화면과 [내 정보] → [프로필 공개 설정]이 같이 쓴다. 안내 문구의 원본은 VISIBILITY_GUIDE.
 */
export function VisibilityFields({ defaultValue = [], showEditNote = true }: { defaultValue?: readonly string[]; showEditNote?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-bold text-zinc-900">소개받는 분에게 공개할 항목</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">체크한 항목만 소개 화면에 보여요. 체크하지 않으면 비공개로, 상대 화면에 그 항목이 보이지 않아요.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {VISIBILITY_FIELDS.map((field) => (
            <label key={field.key} className={chipClass + " cursor-pointer"}>
              <input type="checkbox" name="publicFields" value={field.key} defaultChecked={defaultValue.includes(field.key)} className="accent-brand-500" />
              {field.label} 공개
            </label>
          ))}
        </div>
      </div>

      <p className="rounded-2xl bg-brand-50 px-4 py-3 text-xs leading-relaxed font-semibold text-brand-700">🔒 {VISIBILITY_GUIDE.adminUse}</p>

      <div className="grid gap-2 sm:grid-cols-2">
        {[VISIBILITY_GUIDE.public, VISIBILITY_GUIDE.private].map((guide) => (
          <div key={guide.title} className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs leading-relaxed">
            <p className="font-extrabold text-zinc-900">{guide.title}</p>
            <p className="mt-1 text-zinc-600"><span className="font-bold text-brand-700">좋은 점</span> {guide.pros}</p>
            <p className="mt-1 text-zinc-600"><span className="font-bold text-zinc-500">아쉬운 점</span> {guide.cons}</p>
          </div>
        ))}
      </div>

      {showEditNote ? <p className="text-xs text-zinc-500">{VISIBILITY_GUIDE.editable}</p> : null}
    </div>
  );
}
