"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { buildFeedText, FEED_TOPIC_PARAM, type FeedTopic, type FeedTopicKey } from "@/features/marketing/domain/feed";
import { capturePart, download, toPngUnderLimit } from "@/features/marketing/lib/detail-capture";
import { PRODUCTION_URL } from "@/features/site/domain/site";

const FEED_SIZE = 1080; // 이미지 한 변(px)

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
 * 홍보 피드 만들기. 주제를 고르면 1080×1080 이미지 미리보기와 글이 바뀐다. 고른 주제는 주소(?topic=)에 남아 새로고침해도 유지된다.
 * 모바일: 주제 버튼 2열 → 미리보기(폭 가득) → 다운로드 → 글. 데스크톱(lg 이상): 왼쪽 이미지, 오른쪽 글.
 * 글은 화면에서 고친 뒤 복사한다(저장하지 않는다). 이미지는 문구를 고치지 않는다(원본 brand-story.ts).
 */
export function FeedBuilder({ topics }: { topics: FeedTopic[] }) {
  const urlTopic                = useSearchParams().get(FEED_TOPIC_PARAM);
  const first                   = topics.find((t) => t.locked === null) ?? topics[0];
  const fromUrl                 = topics.find((t) => t.key === urlTopic && t.locked === null);
  const [key, setKey]           = useState<FeedTopicKey>((fromUrl ?? first).key);
  const topic                   = topics.find((t) => t.key === key) ?? first;
  const [text, setText]         = useState(() => buildFeedText(fromUrl ?? first));
  const [copied, setCopied]     = useState(false);
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState("");
  const locked                  = topics.find((t) => t.locked !== null);

  function choose(next: FeedTopic) {
    setKey(next.key);
    setText(buildFeedText(next));
    setError("");
    const params = new URLSearchParams(window.location.search);
    params.set(FEED_TOPIC_PARAM, next.key);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }

  async function copy() {
    if (await copyText(text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  }

  const rootRef = useRef<HTMLDivElement>(null);

  async function save() {
    const root = rootRef.current;
    const card = root?.firstElementChild;
    if (!root || !(card instanceof HTMLElement)) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      await document.fonts.ready;
      const canvas = await capturePart(root, [card], 1);
      const png    = await toPngUnderLimit(canvas);
      download(png.blob, `rotable-online-feed-${topic.key}.png`);
    } catch {
      setError("이미지를 만들지 못했어요. 새로고침한 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body">
          <div className="row g-2" role="group" aria-label="피드 주제">
            {topics.map((t) => (
              <div key={t.key} className="col-6 col-md-4 col-xl-2">
                <button
                  type="button"
                  className={"btn btn-lg w-100 text-nowrap" + (t.key === topic.key ? " btn-primary" : "")}
                  aria-pressed={t.key === topic.key}
                  disabled={t.locked !== null}
                  title={t.locked ?? undefined}
                  onClick={() => choose(t)}
                >
                  {t.locked !== null ? <i className="ti ti-lock me-1" aria-hidden="true" /> : null}{t.label}
                </button>
              </div>
            ))}
          </div>
          {locked ? <div className="form-hint text-secondary small mt-2"><i className="ti ti-lock me-1" aria-hidden="true" />{locked.label}: {locked.locked}</div> : null}
        </div>
      </div>

      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-header"><h3 className="card-title"><i className="ti ti-photo me-1" aria-hidden="true" />피드 이미지 <span className="text-secondary small ms-1">1080 × 1080</span></h3></div>
            <div className="card-body d-flex flex-column gap-3">
              <FeedPreview rootRef={rootRef} topic={topic} />
              <button type="button" className="btn btn-primary btn-lg w-100" onClick={save} disabled={busy}>
                <i className={`ti ti-${busy ? "loader-2" : "download"} me-1`} aria-hidden="true" />{busy ? "만드는 중…" : "이미지 다운로드 (1080×1080 PNG)"}
              </button>
              {error ? <div className="text-danger small">{error}</div> : null}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center gap-2">
              <h3 className="card-title mb-0"><i className="ti ti-file-text me-1" aria-hidden="true" />피드 글</h3>
              <button type="button" className="btn btn-outline-secondary ms-auto" onClick={() => setText(buildFeedText(topic))}>
                <i className="ti ti-refresh me-1" aria-hidden="true" />기본 문구로
              </button>
            </div>
            <div className="card-body d-flex flex-column gap-3">
              <textarea className="form-control flex-fill" rows={18} value={text} onChange={(e) => setText(e.target.value)} style={{ lineHeight: 1.75 }} />
              <button type="button" className="btn btn-primary btn-lg w-100" onClick={copy}>
                <i className={`ti ti-${copied ? "check" : "copy"} me-1`} aria-hidden="true" />{copied ? "복사됨" : "글 복사"}
              </button>
              <div className="text-secondary small">자유롭게 고친 뒤 복사하세요. 저장되지 않아요.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 1080×1080 그림을 카드 폭에 맞게 줄여 보여 준다. 저장할 때는 줄이지 않은 원래 크기로 찍는다(capturePart 가 style 을 뺀다). */
function FeedPreview({ rootRef, topic }: { rootRef: React.RefObject<HTMLDivElement | null>; topic: FeedTopic }) {
  const boxRef            = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }
    const observer = new ResizeObserver(() => setScale(box.clientWidth / FEED_SIZE));
    observer.observe(box);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="adm-feed-preview">
      <div ref={rootRef} className="dp-root adm-feed-root" style={{ transform: `scale(${scale})` }}>
        <FeedArtwork key={topic.key} topic={topic} />
      </div>
    </div>
  );
}

/** 글자 크기를 줄여 가며 맞출 때의 한 번에 줄이는 비율과 하한. 하한까지 줄여도 넘치면 그대로 둔다(문구가 아주 길 때만). */
const FIT_STEP = 0.05;
const FIT_MIN  = 0.6;

/**
 * 피드 그림 한 장(1080×1080). 색은 .dp-root 의 --adm-dp-* 와 --adm-primary 만 쓴다.
 * 구성: 머리(로고·제목·한 줄) → 목록(남은 높이) → 바닥 줄. 목록 글이 길어 넘치면(주제마다 항목 수·길이가 다르다)
 * 목록의 글자 크기를 FIT_STEP 씩 줄여 남은 높이 안에 들어오게 한다. 바닥 줄과 겹치지 않는다.
 * 줄인 배율은 주제를 바꾸면 처음(1)부터 다시 잰다(부모가 key 로 다시 만든다).
 */
function FeedArtwork({ topic }: { topic: FeedTopic }) {
  const host          = PRODUCTION_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const listRef       = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const f             = (px: number): number => Math.round(px * fit);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && list.scrollHeight > list.clientHeight + 1 && fit > FIT_MIN) {
      setFit((v) => Math.max(FIT_MIN, v - FIT_STEP));
    }
  }, [fit]);

  const card = { background: "#fff", borderRadius: 28, boxShadow: "0 6px 24px rgba(255, 45, 138, 0.10)" } as const;
  const badge = (text: string, solid: boolean) => (
    <span style={{ flex: "0 0 auto", width: f(44), height: f(44), borderRadius: f(22), display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: f(24), fontWeight: 900, color: solid ? "#fff" : "var(--adm-primary)", background: solid ? "var(--adm-primary)" : "var(--adm-dp-soft)" }}>{text}</span>
  );

  return (
    <section style={{ width: FEED_SIZE, height: FEED_SIZE, display: "flex", flexDirection: "column", padding: "64px 72px 52px", background: "linear-gradient(160deg, var(--adm-dp-soft) 0%, #fff 45%, var(--adm-dp-pink-2) 100%)", boxSizing: "border-box", overflow: "hidden" }}>
      <div style={{ flex: "0 0 auto", display: "flex", alignItems: "center", gap: 16 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 캡처(modern-screenshot)가 그대로 찍을 수 있게 일반 img 를 쓴다 */}
        <img src="/rotable-logo.png" alt="" width={60} height={60} style={{ width: 60, height: 60, borderRadius: 16 }} />
        <span style={{ fontSize: 28, fontWeight: 800, color: "var(--adm-primary)", letterSpacing: "0.04em" }}>ROTABLE ONLINE</span>
      </div>

      <div style={{ flex: "0 0 auto", marginTop: 32, fontSize: 54, fontWeight: 800, lineHeight: 1.25, color: "var(--adm-dp-dark)" }}>{topic.title}</div>
      <div style={{ flex: "0 0 auto", marginTop: 12, fontSize: 28, fontWeight: 600, lineHeight: 1.4, color: "var(--adm-dp-muted)" }}>{topic.lead}</div>

      {/* 목록: 남은 높이를 모두 쓰고, 넘치면 위의 fit 이 글자를 줄인다 */}
      <div ref={listRef} style={{ flex: "1 1 0", minHeight: 0, marginTop: 32, display: "flex", flexDirection: "column", gap: f(16), overflow: "hidden" }}>
        {topic.items.map((item) => {
          if (topic.layout === "qa") {
            const [before, strong, after] = item.answer ?? ["", item.body, ""];

            return (
              <div key={item.title} style={{ ...card, flex: "1 0 auto", display: "flex", flexDirection: "column", justifyContent: "center", gap: f(10), padding: `${f(16)}px 28px` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  {badge("Q", false)}
                  <span style={{ fontSize: f(30), fontWeight: 800, color: "var(--adm-dp-dark)", lineHeight: 1.3 }}>{item.title}</span>
                </div>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
                  {badge("A", true)}
                  <span style={{ fontSize: f(24), fontWeight: 500, color: "var(--adm-dp-text)", lineHeight: 1.5, paddingTop: f(6) }}>
                    {before}
                    <span style={{ fontWeight: 800, color: "var(--adm-dp-dark)", background: "linear-gradient(transparent 55%, var(--adm-dp-pink-2) 55%)" }}>{strong}</span>
                    {after}
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div key={item.title} style={{ ...card, flex: "1 0 auto", display: "flex", alignItems: "center", gap: 24, padding: `${f(16)}px 32px` }}>
              <i className={`ti ti-${item.icon}`} aria-hidden="true" style={{ fontSize: f(50), color: "var(--adm-primary)", flex: "0 0 auto" }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: f(30), fontWeight: 800, color: "var(--adm-dp-dark)", lineHeight: 1.3 }}>{item.title}</div>
                <div style={{ marginTop: f(6), fontSize: f(24), fontWeight: 500, color: "var(--adm-dp-text)", lineHeight: 1.45 }}>{item.body}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ flex: "0 0 auto", marginTop: 28, paddingTop: 20, borderTop: "2px solid rgba(255, 45, 138, 0.15)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 24, fontSize: 24, fontWeight: 700, color: "var(--adm-dp-muted)", whiteSpace: "nowrap" }}>
        <span>운영진이 직접 소개하는 온라인 소개팅</span>
        <span style={{ color: "var(--adm-primary)" }}>{host}</span>
      </div>
    </section>
  );
}
