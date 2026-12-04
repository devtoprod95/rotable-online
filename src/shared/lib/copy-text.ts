"use client";

/** clipboard API 를 못 쓰는 환경(http 등)에서는 숨긴 textarea 로 복사한다(rotable 의 번호 복사와 같다). */
export async function copyText(text: string): Promise<void> {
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
