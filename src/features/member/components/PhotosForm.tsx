"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, primaryButtonClass } from "@/shared/components/form-ui";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { PhotoPicker } from "@/features/member/components/PhotoPicker";
import { usePhotoLists } from "@/features/member/components/use-photo-lists";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { LIMITS } from "@/features/member/domain/member-options";

/** 내 정보의 프로필 사진 수정. 기존 사진을 불러와 순서를 바꾸거나 지우고 새로 올린 뒤, 저장하면 지금 목록으로 통째로 바뀐다. */
export function PhotosForm({ initialIds }: { initialIds: { face: number[]; style: number[] } }) {
  const router                = useRouter();
  const photos                = usePhotoLists(initialIds);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [done, setDone]       = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (photos.face.length !== LIMITS.FACE_PHOTO_COUNT) {
      setError(`얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장을 올려 주세요.`);
    } else if (photos.style.length < LIMITS.STYLE_PHOTO_MIN) {
      setError(`스타일 사진을 ${LIMITS.STYLE_PHOTO_MIN}장 이상 올려 주세요.`);
    } else {
      setConfirm(true);
    }
  }

  async function save() {
    setBusy(true);

    const form = new FormData();
    // 기존 사진은 id 만 보내고(layout), 새로 고른 사진만 파일로 올린다. 그대로 둔 사진은 서버에서 건드리지 않는다.
    form.append("faceLayout", JSON.stringify(photos.face.map((p) => p.id ?? null)));
    form.append("styleLayout", JSON.stringify(photos.style.map((p) => p.id ?? null)));
    photos.face.filter((p) => p.id === undefined).forEach((p, i) => form.append("facePhotos", p.blob, `face-${i + 1}.jpg`));
    photos.style.filter((p) => p.id === undefined).forEach((p, i) => form.append("stylePhotos", p.blob, `style-${i + 1}.jpg`));

    try {
      const res  = await fetch("/api/member/photos", { method: "PUT", body: form });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      if (!res.ok) {
        setError(json?.message ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      setDone(true);
    } catch {
      setConfirm(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  // 기존 사진을 다 불러온 뒤에 폼을 보여 준다(빈 칸이 먼저 보였다가 사진이 채워지면 어색하다). 불러오는 동안은 화면 공통 로딩을 띄운다.
  if (photos.loading) {
    return <LoadingMark />;
  }

  return (
    <form onSubmit={onSubmit} className="card-soft flex flex-col gap-5 rounded-3xl bg-white p-5">
      <AlertModal open={error !== null || photos.loadFailed} title="확인해 주세요" message={error ?? "기존 사진을 불러오지 못했어요. 사진을 새로 올려 주세요."} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="📸"
        title="사진을 저장했어요"
        onClose={() => {
          setDone(false);
          router.replace("/me");
          router.refresh();
        }}
      />
      <ConfirmModal
        open={confirm}
        icon="📸"
        title="사진을 저장할까요?"
        message="바뀐 사진만 반영돼요."
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={save}
        onClose={() => setConfirm(false)}
      />

      <Field label={`얼굴이 잘 나온 사진 ${LIMITS.FACE_PHOTO_COUNT}장`}>
        <PhotoPicker photos={photos.face} max={LIMITS.FACE_PHOTO_COUNT} onChange={photos.setFace} />
      </Field>
      <Field label={`스타일(전신·분위기) 사진 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장`}>
        <PhotoPicker photos={photos.style} max={LIMITS.STYLE_PHOTO_MAX} onChange={photos.setStyle} />
      </Field>
      <button type="submit" disabled={busy || photos.loading} className={primaryButtonClass}>
        저장하기
      </button>
    </form>
  );
}
