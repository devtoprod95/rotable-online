"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { buildChatGuide, buildClaimMessage, buildClubIntro, buildHashtags, buildInviteMessage, buildOpenChatNotice } from "@/features/marketing/domain/chat-guide";
import { TRAFFIC_PARAM, trackedUrl } from "@/features/marketing/domain/traffic-source";
import { DETAIL_PLATFORMS, CHAT_PLATFORM_KEYS, hasFreeEvent, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";

type Mode = "guide" | "invite" | "claim" | "intro" | "notice";

/** 멘트 화면을 열 때 선택돼 있는 플랫폼. 상세페이지 화면의 기본(DEFAULT_DETAIL_PLATFORM)과는 따로 정한다. */
const DEFAULT_PLATFORM: DetailPlatform = "munto";
/** 플랫폼 버튼 순서: 기본 플랫폼을 맨 앞에 둔다. */
const PLATFORM_ORDER: DetailPlatform[] = [DEFAULT_PLATFORM, ...CHAT_PLATFORM_KEYS.filter((key) => key !== DEFAULT_PLATFORM)];

const MODES: { value: Mode; label: string; icon: string }[] = [
  { value: "guide",  label: "채팅방 안내 멘트", icon: "message-2" },
  { value: "invite", label: "초대 멘트",        icon: "mail-heart" },
  { value: "claim",  label: "접수 멘트",        icon: "clipboard-check" },
  { value: "intro",  label: "소개글",           icon: "heart" },
  { value: "notice", label: "오픈채팅 공지",    icon: "pin" },
];

/** 주소의 ?mode= 값. 새로고침해도 보던 탭이 유지된다. 값이 없거나 모르는 값이면 첫 탭. */
const MODE_PARAM = "mode";
const parseMode  = (value: string | null): Mode => MODES.find((m) => m.value === value)?.value ?? "guide";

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
 * - 채팅방 안내 멘트: 구매·참여한 분께 안내 사이트·가입 조건·소개 지연 안내를 보낸다. 안내 사이트 주소는 두 멘트가 같이 쓰고, 고칠 수 있고 따로 복사한다.
 * - 초대 멘트: 아직 가입하지 않은 분께 먼저 보내는 권유 메시지(안내 사이트 주소를 넣는다). 이용 조건(무료 기본 / 참가비 안내)을 고른다. 성별 구분은 없다.
 * 문구는 화면에서 자유롭게 고친 뒤 복사한다(저장하지 않는다). 옵션·주소를 바꾸면 기본 문구로 다시 채워진다. 문구의 원본은 buildChatGuide·buildInviteMessage.
 */
export function ChatGuideBuilder({ url: initialUrl, year, limit, fripOptions, lifetimePrice }: { url: string; year: number; limit: number | null; fripOptions: DetailOption[]; lifetimePrice: number }) {
  const initialMode             = parseMode(useSearchParams().get(MODE_PARAM));
  const [mode, setMode]         = useState<Mode>(initialMode);
  const [platform, setPlatform] = useState<DetailPlatform>(DEFAULT_PLATFORM);
  const [free, setFree]         = useState(true);
  const [url, setUrl]           = useState(initialUrl);
  const [copied, setCopied]     = useState<"text" | "url" | "tags" | null>(null);

  const freeByDefault = (p: DetailPlatform) => DETAIL_PLATFORMS[p].freeEvent || hasFreeEvent(fripOptions);
  const make          = (m: Mode, p: DetailPlatform, u: string, f: boolean): string => (m === "claim" ? buildClaimMessage() : m === "intro" ? buildClubIntro() : m === "notice" ? buildOpenChatNotice() : m === "guide" ? buildChatGuide({ platform: p, url: u, year, limit, lifetimePrice, options: p === "frip" ? fripOptions : [] }) : buildInviteMessage({ platform: p, url: u, free: f, limit, options: p === "frip" ? fripOptions : [], lifetimePrice }));
  const [text, setText]         = useState(() => make(initialMode, DEFAULT_PLATFORM, initialUrl, true));
  const [tags, setTags]         = useState(() => buildHashtags());

  function update(next: Partial<{ mode: Mode; platform: DetailPlatform; url: string; free: boolean }>) {
    const m = next.mode ?? mode;
    const p = next.platform ?? platform;
    const u = next.url ?? url;
    const f = next.free ?? (next.platform ? freeByDefault(next.platform) : free);

    setMode(m);
    setPlatform(p);
    setUrl(u);
    setFree(f);
    setText(make(m, p, u, f));

    if (next.mode) {
      const params = new URLSearchParams(window.location.search);
      params.set(MODE_PARAM, m);
      window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
    }
  }

  async function copy(kind: "text" | "url" | "tags") {
    if (await copyText(kind === "text" ? text : kind === "tags" ? tags : trackedUrl(url, platform))) {
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1500);
    }
  }

  return (
    <div className="card">
      <div className="card-body d-flex flex-column gap-3">
        {/* 모바일(375px)은 2열 × 2줄, md 이상은 한 줄에 4개. 버튼 높이는 40px 이상. */}
        <div className="row g-2" role="group" aria-label="멘트 종류">
          {MODES.map((m) => (
            <div key={m.value} className="col-6 col-md">
              <button type="button" className={"btn btn-lg w-100 text-nowrap" + (m.value === mode ? " btn-primary" : "")} aria-pressed={m.value === mode} onClick={() => update({ mode: m.value })}>
                <i className={`ti ti-${m.icon} me-1`} aria-hidden="true" />{m.label}
              </button>
            </div>
          ))}
        </div>

        {mode === "claim" || mode === "intro" || mode === "notice" ? null : (
        <div className="row g-3">
          <div className="col-12 col-md">
            <label className="form-label mb-1">플랫폼</label>
            <div className="btn-group w-100" role="group" aria-label="플랫폼">
              {PLATFORM_ORDER.map((key) => (
                <button key={key} type="button" className={"btn" + (key === platform ? " btn-primary" : "")} aria-pressed={key === platform} onClick={() => update({ platform: key })}>
                  {DETAIL_PLATFORMS[key].name}
                </button>
              ))}
            </div>
          </div>
          {mode === "invite" && !freeByDefault(platform) ? (
            <>
              <div className="col-12 col-md">
                <label className="form-label mb-1">이용 조건</label>
                <div className="btn-group w-100" role="group" aria-label="이용 조건">
                  <button type="button" className={"btn" + (free ? " btn-primary" : "")} aria-pressed={free} onClick={() => update({ free: true })}>무료</button>
                  <button type="button" className={"btn" + (!free ? " btn-primary" : "")} aria-pressed={!free} onClick={() => update({ free: false })}>참가비 안내</button>
                </div>
              </div>
            </>
          ) : null}
        </div>
        )}

        {mode === "claim" || mode === "intro" || mode === "notice" ? null : (
        <div>
          <label className="form-label mb-1" htmlFor="chat-guide-url">안내 사이트 주소</label>
          <div className="input-group">
            <input id="chat-guide-url" type="url" className="form-control" value={url} onChange={(e) => update({ url: e.target.value })} placeholder="https://" />
            <button type="button" className="btn btn-outline-primary" onClick={() => copy("url")}>
              <i className={`ti ti-${copied === "url" ? "check" : "link"} me-1`} aria-hidden="true" />{copied === "url" ? "복사됨" : "주소 복사"}
            </button>
          </div>
          <div className="form-hint text-secondary small mt-1">주소를 고치면 아래 멘트에도 바로 들어가요. 멘트를 직접 고친 뒤 주소를 바꾸면 기본 문구로 다시 채워져요.</div>
          <div className="form-hint small mt-1">멘트와 복사되는 주소에는 유입 경로 확인용 <code>?{TRAFFIC_PARAM}={platform}</code> 가 자동으로 붙어요.</div>
        </div>
        )}

        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="badge bg-pink-lt">{mode === "claim" || mode === "intro" || mode === "notice" ? "" : `${DETAIL_PLATFORMS[platform].name} · `}{MODES.find((m) => m.value === mode)?.label}</span>
          <span className="text-secondary small">자유롭게 고친 뒤 복사하세요. 저장되지 않아요.</span>
          <div className="ms-auto d-flex gap-2">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setText(make(mode, platform, url, free))}>
              <i className="ti ti-refresh me-1" aria-hidden="true" />기본 문구로
            </button>
            <button type="button" className="btn btn-primary" onClick={() => copy("text")}>
              <i className={`ti ti-${copied === "text" ? "check" : "copy"} me-1`} aria-hidden="true" />{copied === "text" ? "복사됨" : "멘트 복사"}
            </button>
          </div>
        </div>

        <textarea className="form-control" rows={20} value={text} onChange={(e) => setText(e.target.value)} style={{ lineHeight: 1.75 }} />

        {mode === "notice" ? (
          <div className="d-flex flex-column gap-2">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <span className="badge bg-pink-lt"><i className="ti ti-hash me-1" aria-hidden="true" />소개팅 태그</span>
              <span className="text-secondary small">공지와 따로 복사해 붙여 넣으세요. 필요 없는 태그는 지워도 돼요.</span>
              <div className="ms-auto d-flex gap-2">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setTags(buildHashtags())}>
                  <i className="ti ti-refresh me-1" aria-hidden="true" />기본 태그로
                </button>
                <button type="button" className="btn btn-primary" onClick={() => copy("tags")}>
                  <i className={`ti ti-${copied === "tags" ? "check" : "copy"} me-1`} aria-hidden="true" />{copied === "tags" ? "복사됨" : "태그 복사"}
                </button>
              </div>
            </div>
            <textarea className="form-control" rows={8} value={tags} onChange={(e) => setTags(e.target.value)} style={{ lineHeight: 1.75 }} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
