"use client";

import { useEffect, useState } from "react";

/** 숫자만 저장된 휴대폰 번호를 010-1234-5678 모양으로 보여 준다. */
const formatPhone = (phone: string): string => phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");

const TOAST_MS = 1800;

/** clipboard API 를 못 쓰는 환경(http 등)에서는 숨긴 textarea 로 복사한다(rotable 의 번호 복사와 같다). */
async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const ta          = document.createElement("textarea");
  ta.value          = text;
  ta.style.position = "fixed";
  ta.style.left     = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } finally {
    document.body.removeChild(ta);
  }
}

/**
 * 서로 매칭 희망 카드 맨 위의 상대 연락처. 누르면 번호를 복사하고, 이 영역 오른쪽 위에 작은 토스트로 알린다(rotable 의 번호 복사 토스트와 같은 모양).
 * 번호의 원본은 member_accounts.phone, 공개 조건은 listChosenMe.
 */
export function PartnerPhoneCopy({ phone }: { phone: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), TOAST_MS);

    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={() => void copyText(phone).catch(() => undefined).then(() => setCopied(true))}
      className="relative w-full rounded-2xl border-2 border-brand-300 bg-brand-50 px-4 py-4 text-center transition hover:bg-brand-100"
    >
      <p className="text-sm font-semibold text-brand-700">💞 두 분 모두 매칭권을 구매했어요. 상대의 연락처예요</p>
      <p className="mt-1 text-2xl font-extrabold text-zinc-900">{formatPhone(phone)}</p>
      <p className="mt-1 text-xs font-semibold text-brand-600">누르면 번호가 복사돼요</p>
      <p className="mt-1 text-xs text-zinc-500">소개 목적 외에 이용하거나 외부에 공유할 수 없어요.</p>

      {/* 카드(캐러셀)가 바깥을 잘라 내므로 토스트는 영역 안쪽 오른쪽 위에 둔다. */}
      {copied ? (
        <span role="status" className="pointer-events-none absolute top-2 right-2 rounded-full bg-brand-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-lg">
          복사되었어요!
        </span>
      ) : null}
    </button>
  );
}
