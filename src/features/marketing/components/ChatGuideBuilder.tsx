"use client";

import { useState } from "react";
import { buildChatGuide, buildInviteMessage } from "@/features/marketing/domain/chat-guide";
import { DETAIL_PLATFORMS, DETAIL_PLATFORM_KEYS, DEFAULT_DETAIL_PLATFORM, type DetailPlatform } from "@/features/marketing/domain/detail-page";
import { GENDER, type Gender } from "@/features/member/domain/member-options";

type Mode = "guide" | "invite";

const MODES: { value: Mode; label: string; icon: string }[] = [
  { value: "guide",  label: "채팅방 안내 멘트", icon: "message-2" },
  { value: "invite", label: "초대 멘트",        icon: "mail-heart" },
];

/** 클립보드로 복사한다. 권한이 없으면 false. */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);

    return true;
  } catch {
    return false;
  }
}

/**
 * 플랫폼(프립·문토) 멘트 만들기 한 페이지.
 * - 채팅방 안내 멘트: 구매·참여한 분께 안내 사이트·가입 조건·소개 지연 안내를 보낸다. 안내 사이트 주소는 고칠 수 있고 따로 복사한다.
 * - 초대 멘트: 아직 가입하지 않은 분께 먼저 보내는 권유 메시지(플랫폼이 외부 주소를 금지하므로 주소 없이 프로필로 안내). 받는 분 성별을 고른다.
 * 문구는 화면에서 자유롭게 고친 뒤 복사한다(저장하지 않는다). 옵션·주소를 바꾸면 기본 문구로 다시 채워진다. 문구의 원본은 buildChatGuide·buildInviteMessage.
 */
export function ChatGuideBuilder({ url: initialUrl, year }: { url: string; year: number }) {
  const [mode, setMode]         = useState<Mode>("guide");
  const [platform, setPlatform] = useState<DetailPlatform>(DEFAULT_DETAIL_PLATFORM);
  const [gender, setGender]     = useState<Gender>(GENDER.FEMALE);
  const [url, setUrl]           = useState(initialUrl);
  const [copied, setCopied]     = useState<"text" | "url" | null>(null);

  const make                    = (m: Mode, p: DetailPlatform, g: Gender, u: string): string => (m === "guide" ? buildChatGuide({ platform: p, url: u, year }) : buildInviteMessage({ platform: p, gender: g }));
  const [text, setText]         = useState(() => make("guide", DEFAULT_DETAIL_PLATFORM, GENDER.FEMALE, initialUrl));

  function update(next: Partial<{ mode: Mode; platform: DetailPlatform; gender: Gender; url: string }>) {
    const m = next.mode ?? mode;
    const p = next.platform ?? platform;
    const g = next.gender ?? gender;
    const u = next.url ?? url;

    setMode(m);
    setPlatform(p);
    setGender(g);
    setUrl(u);
    setText(make(m, p, g, u));
  }

  async function copy(kind: "text" | "url") {
    if (await copyText(kind === "text" ? text : url)) {
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1500);
    }
  }

  return (
    <div className="card">
      <div className="card-body d-flex flex-column gap-3">
        <div className="btn-group w-100" role="group" aria-label="멘트 종류">
          {MODES.map((m) => (
            <button key={m.value} type="button" className={"btn btn-lg" + (m.value === mode ? " btn-primary" : "")} aria-pressed={m.value === mode} onClick={() => update({ mode: m.value })}>
              <i className={`ti ti-${m.icon} me-1`} aria-hidden="true" />{m.label}
            </button>
          ))}
        </div>

        <div className="row g-3">
          <div className="col-12 col-md">
            <label className="form-label mb-1">플랫폼</label>
            <div className="btn-group w-100" role="group" aria-label="플랫폼">
              {DETAIL_PLATFORM_KEYS.map((key) => (
                <button key={key} type="button" className={"btn" + (key === platform ? " btn-primary" : "")} aria-pressed={key === platform} onClick={() => update({ platform: key })}>
                  {DETAIL_PLATFORMS[key].name}
                </button>
              ))}
            </div>
          </div>
          {mode === "invite" ? (
            <div className="col-12 col-md">
              <label className="form-label mb-1">받는 분 성별</label>
              <div className="btn-group w-100" role="group" aria-label="받는 분 성별">
                <button type="button" className={"btn" + (gender === GENDER.MALE ? " btn-primary" : "")} aria-pressed={gender === GENDER.MALE} onClick={() => update({ gender: GENDER.MALE })}>👨 남성</button>
                <button type="button" className={"btn" + (gender === GENDER.FEMALE ? " btn-primary" : "")} aria-pressed={gender === GENDER.FEMALE} onClick={() => update({ gender: GENDER.FEMALE })}>👩 여성</button>
              </div>
            </div>
          ) : null}
        </div>

        {mode === "guide" ? (
          <div>
            <label className="form-label mb-1" htmlFor="chat-guide-url">안내 사이트 주소</label>
            <div className="input-group">
              <input id="chat-guide-url" type="url" className="form-control" value={url} onChange={(e) => update({ url: e.target.value })} placeholder="https://" />
              <button type="button" className="btn btn-outline-primary" onClick={() => copy("url")}>
                <i className={`ti ti-${copied === "url" ? "check" : "link"} me-1`} aria-hidden="true" />{copied === "url" ? "복사됨" : "주소 복사"}
              </button>
            </div>
            <div className="form-hint text-secondary small mt-1">주소를 고치면 아래 멘트에도 바로 들어가요. 멘트를 직접 고친 뒤 주소를 바꾸면 기본 문구로 다시 채워져요.</div>
          </div>
        ) : (
          <div className="text-secondary small">플랫폼이 외부 주소 안내를 금지하므로, 초대 멘트에는 주소를 적지 않고 &ldquo;프로필을 눌러 상품 확인&rdquo;으로 안내해요.</div>
        )}

        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="badge bg-pink-lt">{DETAIL_PLATFORMS[platform].name} · {MODES.find((m) => m.value === mode)?.label}</span>
          <span className="text-secondary small">자유롭게 고친 뒤 복사하세요. 저장되지 않아요.</span>
          <div className="ms-auto d-flex gap-2">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setText(make(mode, platform, gender, url))}>
              <i className="ti ti-refresh me-1" aria-hidden="true" />기본 문구로
            </button>
            <button type="button" className="btn btn-primary" onClick={() => copy("text")}>
              <i className={`ti ti-${copied === "text" ? "check" : "copy"} me-1`} aria-hidden="true" />{copied === "text" ? "복사됨" : "멘트 복사"}
            </button>
          </div>
        </div>

        <textarea className="form-control" rows={20} value={text} onChange={(e) => setText(e.target.value)} style={{ lineHeight: 1.75 }} />
      </div>
    </div>
  );
}
