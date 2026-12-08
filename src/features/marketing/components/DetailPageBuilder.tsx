"use client";

import { domToCanvas } from "modern-screenshot";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdminAlert, AdminConfirm, AdminDialog } from "@/shared/components/admin/AdminModal";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import { DetailPageArtwork, type DetailPlan } from "@/features/marketing/components/DetailPageArtwork";
import {
  DETAIL_LIMITS,
  DETAIL_MAX_BYTES,
  DETAIL_MAX_PARTS,
  DETAIL_PLATFORM_KEYS,
  DETAIL_PLATFORMS,
  DETAIL_EXPORT_WIDTH,
  DETAIL_SCALE,
  DETAIL_WIDTH,
  sanitizeDetailHtml,
  packSections,
  splitSections,
  type DetailPlatform,
} from "@/features/marketing/domain/detail-page";
import { formatDateTime } from "@/shared/lib/format-date";

interface SaveSummary {
  id:        number;
  platform:  DetailPlatform;
  title:     string;
  adminName: string | null;
  updatedAt: string;
}

type SaveSort = "recent" | "title";

const SAVE_SORTS: { value: SaveSort; label: string }[] = [
  { value: "recent", label: "최근 저장순" },
  { value: "title",  label: "이름순" },
];

/** CSS 안의 url(...) 을 그 CSS 파일 기준의 절대 주소로 바꾼다(글꼴 CSS 를 따로 넘기면 상대 주소를 풀 수 없다). */
const absolutizeUrls = (css: string, base: string): string =>
  css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (match, _quote, url: string) => (url.startsWith("data:") ? match : `url("${new URL(url, base).href}")`));

/** "U+AC00-D7A3, U+0041" → [[0xAC00, 0xD7A3], [0x41, 0x41]] */
const parseUnicodeRange = (value: string): [number, number][] =>
  value.split(",").flatMap((part): [number, number][] => {
    const match = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(part.trim());
    if (match === null) {
      return [];
    }
    const from = parseInt(match[1].replace(/\?/g, "0"), 16);
    const to   = match[2] ? parseInt(match[2], 16) : parseInt(match[1].replace(/\?/g, "f"), 16);

    return [[from, to]];
  });

let fontFacesPromise: Promise<string[]> | null = null;

/**
 * 이 페이지가 쓰는 모든 @font-face(외부 Pretendard CDN 포함). 외부 CSS 는 브라우저가 내용을 읽지 못하게 막아
 * 캡처 라이브러리가 글꼴을 넣지 못하고 기본 글꼴로 그려 줄바꿈이 달라진다. 그래서 CSS 를 직접 받아 넘긴다. 한 번만 받는다.
 */
function pageFontFaces(): Promise<string[]> {
  fontFacesPromise ??= Promise.all(
    [...document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style')].map(async (el) => {
      const base = el instanceof HTMLLinkElement ? el.href : location.href;
      const css  = el instanceof HTMLLinkElement ? await fetch(el.href).then((r) => (r.ok ? r.text() : "")).catch(() => "") : (el.textContent ?? "");

      return (css.match(/@font-face\s*{[^}]*}/g) ?? []).map((face) => absolutizeUrls(face, base));
    }),
  ).then((lists) => lists.flat());

  return fontFacesPromise;
}

const dataUrlCache = new Map<string, Promise<string>>();

/** 글꼴 파일을 data: 주소로. 캡처 이미지(SVG) 안에서는 바깥 주소를 불러오지 못해, 주소 그대로 넘기면 글꼴이 빠지고 아이콘이 네모로 나온다. */
function toDataUrl(url: string): Promise<string> {
  let cached = dataUrlCache.get(url);
  if (cached === undefined) {
    cached = fetch(url)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(url))))
      .then((blob) => new Promise<string>((resolve, reject) => {
        const reader   = new FileReader();
        reader.onload  = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error(url));
        reader.readAsDataURL(blob);
      }));
    dataUrlCache.set(url, cached);
  }

  return cached;
}

/** @font-face 안의 url(...) 을 모두 data: 주소로 바꾼다. 받지 못한 파일은 빼지 않고 그대로 둔다. */
async function embedFace(face: string): Promise<string> {
  const urls  = [...new Set([...face.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]).filter((u) => !u.startsWith("data:")))];
  const pairs = await Promise.all(urls.map(async (url) => [url, await toDataUrl(url).catch(() => url)] as const));

  return pairs.reduce((css, [url, data]) => css.split(`url("${url}")`).join(`url("${data}")`), face);
}

/** 이 장에 나오는 글자. 아이콘(::before 의 content)도 글꼴 글자라 함께 모은다. */
function charsIn(shell: HTMLElement): Set<number> {
  const text = [shell.textContent ?? ""];
  for (const el of [shell, ...shell.querySelectorAll("*")]) {
    for (const pseudo of ["::before", "::after"]) {
      const content = getComputedStyle(el, pseudo).content;
      if (content && content !== "none" && content !== "normal") {
        text.push(content);
      }
    }
  }

  return new Set([...text.join("")].map((ch) => ch.codePointAt(0) ?? 0));
}

/** 이 장에 실제로 나오는 글자의 글꼴 조각만 골라 data: 주소로 넣은 CSS. */
async function fontCssFor(shell: HTMLElement): Promise<string> {
  const codes = charsIn(shell);
  const faces = (await pageFontFaces()).filter((face) => {
    const range = /unicode-range\s*:\s*([^;}]+)/i.exec(face);
    if (range === null) {
      return true;
    }
    const ranges = parseUnicodeRange(range[1]);

    return [...codes].some((code) => ranges.some(([from, to]) => code >= from && code <= to));
  });

  return (await Promise.all(faces.map(embedFace))).join("\n");
}

const isMobileDevice = (): boolean => /Android|Mobile|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** 브라우저 캔버스 한도(한 변·면적). 넘으면 빈 이미지가 나온다. 값은 rotable 상세페이지와 같다. */
function canvasLimits(): { side: number; area: number } {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (ios) {
    return { side: 16384, area: 16_777_216 * 0.98 };
  }

  return isMobileDevice() ? { side: 16384, area: 64_000_000 } : { side: 16000, area: 250_000_000 };
}

/** 저장 배율: DETAIL_SCALE 을 캔버스 한도 안으로 줄인 값. 가장 긴 장에 맞춰 한 번 정하고 모든 장에 같이 쓴다(장마다 폭이 달라지지 않게). */
function safeScale(cssWidth: number, cssHeight: number): number {
  const lim = canvasLimits();

  return Math.min(DETAIL_SCALE, lim.side / cssWidth, lim.side / cssHeight, Math.sqrt(lim.area / (cssWidth * cssHeight)));
}

const toPng = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), "image/png"));

/** 캔버스를 같은 비율로 줄인 새 캔버스(고품질 보간). */
function shrink(canvas: HTMLCanvasElement, ratio: number): HTMLCanvasElement {
  const out  = document.createElement("canvas");
  out.width  = Math.max(1, Math.round(canvas.width * ratio));
  out.height = Math.max(1, Math.round(canvas.height * ratio));
  const ctx  = out.getContext("2d");
  if (ctx !== null) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
  }

  return out;
}

/**
 * PNG 로 만들고, DETAIL_MAX_BYTES(10MB)를 넘으면 넘은 만큼만 줄여 다시 만든다. 파일 크기는 대략 면적에 비례해 비율 = √(상한/크기)에 여유를 둔다.
 * 원본 캔버스에서 매번 한 번에 줄여(여러 번 거듭 줄이면 흐려진다) 상한 안에 들어올 때까지 반복한다. 돌려주는 width 는 실제 저장된 가로 px.
 */
async function toPngUnderLimit(canvas: HTMLCanvasElement): Promise<{ blob: Blob; width: number }> {
  let blob  = await toPng(canvas);
  let ratio = 1;
  let out   = canvas;
  while (blob.size > DETAIL_MAX_BYTES && ratio > 0.3) {
    ratio *= Math.sqrt(DETAIL_MAX_BYTES / blob.size) * 0.97;
    out    = shrink(canvas, ratio);
    blob   = await toPng(out);
  }

  return { blob, width: out.width };
}

/** 요소의 글자가 화면에서 몇 줄로 보이는지(글자 조각의 위치가 다른 줄 수). 직접 담은 글자가 없으면 0. */
function renderedLines(el: Element): number {
  if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "")) {
    return 0;
  }
  const range = document.createRange();
  range.selectNodeContents(el);
  const tops: number[] = [];
  for (const rect of range.getClientRects()) {
    if (rect.width > 0 && !tops.some((top) => Math.abs(top - rect.top) < rect.height / 2)) {
      tops.push(rect.top);
    }
  }

  return tops.length;
}

/**
 * 미리보기에서 한 줄로 보이는 글자는 복사본에서도 줄을 바꾸지 않게 한다.
 * 캡처(SVG 안에 다시 그림)는 글꼴 폭이 아주 조금 달라, 폭에 딱 맞던 한 줄(예: 이벤트 안내 문구)이 마지막 단어에서 넘어가는 일이 있다.
 * 복사본은 원본과 구조가 같으므로 같은 순서로 짝지어 본다.
 */
function keepSingleLines(original: Element, copy: Element) {
  const from = [original, ...original.querySelectorAll("*")];
  const to   = [copy, ...copy.querySelectorAll("*")];
  from.forEach((el, i) => {
    const target = to[i];
    if (target instanceof HTMLElement && renderedLines(el) === 1) {
      target.style.whiteSpace = "nowrap";
    }
  });
}

/**
 * 한 장(섹션 묶음)을 미리보기와 똑같이 그린 캔버스.
 * 미리보기의 .dp-root 를 껍데기만 복사하고 그 안에 이 장의 섹션을 넣어, 화면 밖(같은 문서 안)에 붙여 놓고 통째로 찍는다.
 */
async function capturePart(root: HTMLElement, sections: HTMLElement[], scale: number): Promise<HTMLCanvasElement> {
  const holder = document.createElement("div");
  holder.className = "dp-capture-holder";
  const shell = root.cloneNode(false) as HTMLElement;
  shell.removeAttribute("contenteditable");
  shell.removeAttribute("style"); // 미리보기 축소(transform) 같은 화면용 스타일은 빼고 원래 크기로 찍는다
  sections.forEach((section) => {
    const copy = section.cloneNode(true) as HTMLElement;
    keepSingleLines(section, copy); // 미리보기에서 한 줄이던 글자가 저장한 그림에서 줄바꿈되지 않게
    shell.appendChild(copy);
  });
  holder.appendChild(shell);
  document.body.appendChild(holder);

  try {
    await Promise.all([...shell.querySelectorAll("img")].map((img) => img.decode().catch(() => undefined)));

    return await domToCanvas(shell, { scale, backgroundColor: "#ffffff", font: { cssText: await fontCssFor(shell) } });
  } finally {
    holder.remove();
  }
}

/** 캔버스가 maxHeight(px)보다 길면 같은 높이로 나눠 돌려준다(섹션 하나가 아주 길 때만). 5000 + 자투리 대신 고르게 나눠 아주 짧은 장이 생기지 않게 한다. */
function splitTall(canvas: HTMLCanvasElement, maxHeight: number): HTMLCanvasElement[] {
  const count = Math.ceil(canvas.height / maxHeight);
  if (count <= 1) {
    return [canvas];
  }

  const each = Math.ceil(canvas.height / count);

  return Array.from({ length: count }, (_, i) => {
    const y      = i * each;
    const piece  = document.createElement("canvas");
    piece.width  = canvas.width;
    piece.height = Math.min(each, canvas.height - y);
    piece.getContext("2d")?.drawImage(canvas, 0, y, canvas.width, piece.height, 0, 0, canvas.width, piece.height);

    return piece;
  });
}

function download(blob: Blob, name: string) {
  const url     = URL.createObjectURL(blob);
  const link    = document.createElement("a");
  link.href     = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 화면이 한 번 그려질 때까지 기다린다(탭을 바꾼 직후 높이를 재기 위해). */
const nextPaint = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

interface MenuItem {
  icon:    string;
  label:   string;
  onClick: () => void;
}

/**
 * 툴바 버튼. onMain 이 있으면 [본 동작 | ▾] 로 나뉘고, 없으면 버튼 전체가 ▾ 메뉴를 연다.
 * Tabler JS 를 쓰지 않아 메뉴는 직접 열고 닫는다(바깥을 누르거나 Esc 로 닫힘).
 */
function MenuButton({ label, icon, tone, disabled, onMain, items }: { label: string; icon: string; tone: string; disabled: boolean; onMain?: () => void; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const boxRef          = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (e: Event) => (e instanceof KeyboardEvent ? e.key === "Escape" : !boxRef.current?.contains(e.target as Node)) && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);

    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const content = <><i className={`ti ti-${icon} me-1`} aria-hidden="true" />{label}</>;

  return (
    <div ref={boxRef} className="btn-group adm-detail-menu">
      {onMain ? (
        <>
          <button type="button" className={`btn ${tone}`} disabled={disabled} onClick={onMain}>{content}</button>
          <button type="button" className={`btn ${tone} dropdown-toggle dropdown-toggle-split flex-grow-0`} disabled={disabled} aria-expanded={open} aria-label={`${label} 더 보기`} onClick={() => setOpen((v) => !v)} />
        </>
      ) : (
        <button type="button" className={`btn ${tone} dropdown-toggle`} disabled={disabled} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{content}</button>
      )}
      {open ? (
        <div className="dropdown-menu dropdown-menu-end show adm-detail-menu-list">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className="dropdown-item"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
            >
              <i className={`ti ti-${item.icon} me-2`} aria-hidden="true" />{item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

async function readJson<T>(res: Response): Promise<{ ok: boolean; message: string; data: T | null }> {
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: T } | null;

  return { ok: res.ok && json?.success === true, message: json?.message ?? "요청을 처리하지 못했어요.", data: json?.data ?? null };
}

/**
 * 상세페이지 편집·저장·다운로드(rotable 관리자 상세페이지와 같은 흐름).
 * - 기본 틀: 숨겨 둔 DetailPageArtwork(서비스 상수·이용권으로 그림)의 HTML 을 가져온다.
 * - 편집: [미리보기에서 바로 편집]은 글자를 직접 고치고, [HTML 편집]은 코드를 고친다. 두 탭이 같은 HTML 하나를 고친다.
 * - 저장: 이름을 붙여 marketing_detail_pages 에 저장하고, 저장 목록에서 다시 불러온다. 주소에 ?saveId 가 남아 새로고침해도 이어서 편집한다.
 * - 다운로드: 섹션(data-dp-section) 경계에서 장을 나눠(프립은 장당 세로 sliceHeight 이하, 문토는 최대 DETAIL_MAX_PARTS 장) 전부 또는 원하는 장만 내려받는다.
 */
export function DetailPageBuilder({ initialPlatform, initialSaveId, plans, prefItems }: { initialPlatform: DetailPlatform; initialSaveId: number | null; plans: DetailPlan[]; prefItems: string[] }) {
  const templateRef                       = useRef<HTMLDivElement>(null);
  const previewRef                        = useRef<HTMLDivElement>(null);
  const frameRef                          = useRef<HTMLDivElement>(null);
  const [fit, setFit]                     = useState(1); // 미리보기 축소 비율(1 = 원래 크기)
  const [previewHeight, setPreviewHeight] = useState(0);
  const fromPreview                       = useRef(false); // 미리보기에서 고친 변경이면 미리보기를 다시 그리지 않는다(커서 유지)
  const [platform, setPlatform]           = useState<DetailPlatform>(initialPlatform);
  const [html, setHtml]                   = useState("");
  const [save, setSave]                   = useState<{ id: number; title: string } | null>(null);
  const [dirty, setDirty]                 = useState(false);
  const [tab, setTab]                     = useState<"preview" | "html">("preview");
  const [templateTick, setTemplateTick]   = useState(initialSaveId === null ? 1 : 0); // 올리면 기본 틀을 다시 불러온다
  const cleanReload                       = useRef(false);                            // 플랫폼을 바꿔 기본 틀을 다시 불러오는 경우: 고친 내용이 없으므로 "저장 안 됨"으로 보지 않는다
  const [busy, setBusy]                   = useState("");                             // 진행 중 문구. 비어 있으면 한가함
  const [notice, setNotice]               = useState("");
  const [error, setError]                 = useState<string | null>(null);
  const [nameDialog, setNameDialog]       = useState<{ asNew: boolean; value: string } | null>(null);
  const [saves, setSaves]                 = useState<SaveSummary[] | null>(null);    // null = 저장 목록 닫힘
  const [saveSort, setSaveSort]           = useState<SaveSort>("recent");
  const [removing, setRemoving]           = useState<SaveSummary | null>(null);
  const [discard, setDiscard]             = useState<(() => void) | null>(null);     // 저장하지 않은 내용을 버리고 할 일
  const [pick, setPick]                   = useState<{ labels: string[]; value: number } | null>(null);

  // 기본 틀 불러오기. 같은 커밋에서 플랫폼이 바뀌었어도 숨긴 틀은 이미 새 플랫폼으로 그려져 있다.
  useEffect(() => {
    if (templateTick > 0 && templateRef.current !== null) {
      setHtml(templateRef.current.innerHTML);
      setDirty(templateTick > 1 && !cleanReload.current);
      cleanReload.current = false;
    }
  }, [templateTick]);

  // 카드 폭·그림 높이가 바뀔 때마다 축소 비율을 다시 잰다(transform 은 offsetHeight 에 영향을 주지 않는다).
  useEffect(() => {
    const frame   = frameRef.current;
    const preview = previewRef.current;
    if (frame === null || preview === null) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (frame.clientWidth > 0) {
        setFit(Math.min(1, frame.clientWidth / DETAIL_WIDTH));
      }
      setPreviewHeight(preview.offsetHeight);
    });
    observer.observe(frame);
    observer.observe(preview);

    return () => observer.disconnect();
  }, []);

  // HTML 탭·불러오기로 바뀐 내용을 미리보기에 그린다.
  useEffect(() => {
    if (fromPreview.current) {
      fromPreview.current = false;
    } else if (previewRef.current !== null) {
      previewRef.current.innerHTML = sanitizeDetailHtml(html);
    }
  }, [html]);

  // 주소에 플랫폼·저장본을 남겨 새로고침해도 이어서 편집한다.
  useEffect(() => {
    window.history.replaceState(null, "", `?platform=${platform}${save ? `&saveId=${save.id}` : ""}`);
  }, [platform, save]);

  const loadSave = useCallback(async (id: number) => {
    setBusy("불러오는 중…");
    try {
      const res = await readJson<{ id: number; platform: DetailPlatform; title: string; html: string }>(await adminFetch(`/api/admin/detail-pages/${id}`));
      if (!res.ok || res.data === null) {
        setError(res.message);

        return;
      }
      setPlatform(res.data.platform);
      setHtml(res.data.html);
      setSave({ id: res.data.id, title: res.data.title });
      setDirty(false);
      setSaves(null);
      setNotice(`"${res.data.title}"을 불러왔어요.`);
    } finally {
      setBusy("");
    }
  }, []);

  // 주소의 ?saveId 저장본을 처음 한 번 불러온다(첫 화면을 그린 뒤 요청한다).
  useEffect(() => {
    if (initialSaveId === null) {
      return;
    }
    const timer = setTimeout(() => void loadSave(initialSaveId), 0);

    return () => clearTimeout(timer);
  }, [initialSaveId, loadSave]);

  /** 저장하지 않은 내용이 있으면 먼저 물어본다. */
  const guard = (action: () => void) => (dirty ? setDiscard(() => action) : action());

  function onPreviewInput() {
    if (previewRef.current !== null) {
      fromPreview.current = true;
      setHtml(previewRef.current.innerHTML);
      setDirty(true);
    }
  }

  function changePlatform(next: DetailPlatform) {
    setPlatform(next);
    // 아직 고치지 않은 기본 틀이면 새 플랫폼 문구로 다시 불러온다. 고친 내용·저장본은 그대로 둔다(저장할 때 이 플랫폼으로 저장).
    if (!dirty && save === null) {
      cleanReload.current = true;
      setTemplateTick((n) => n + 1);
    } else {
      setDirty(true);
    }
  }

  async function submitSave(asNew: boolean, title: string) {
    setBusy("저장하는 중…");
    try {
      const target = asNew || save === null ? null : save.id;
      const res    = await readJson<{ id: number }>(
        await adminFetch(target === null ? "/api/admin/detail-pages" : `/api/admin/detail-pages/${target}`, {
          method:  target === null ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ platform, title, html }),
        }),
      );
      if (!res.ok || res.data === null) {
        setError(res.message);

        return;
      }
      setSave({ id: res.data.id, title });
      setDirty(false);
      setNameDialog(null);
      setNotice(`"${title}"으로 저장했어요 · ${formatDateTime(new Date())}`);
    } finally {
      setBusy("");
    }
  }

  async function openSaves() {
    setBusy("목록을 불러오는 중…");
    try {
      const res = await readJson<SaveSummary[]>(await adminFetch("/api/admin/detail-pages"));
      if (res.ok) {
        setSaves(res.data ?? []);
      } else {
        setError(res.message);
      }
    } finally {
      setBusy("");
    }
  }

  async function removeSave(target: SaveSummary) {
    setBusy("삭제하는 중…");
    try {
      const res = await readJson<null>(await adminFetch(`/api/admin/detail-pages/${target.id}`, { method: "DELETE" }));
      if (!res.ok) {
        setError(res.message);

        return;
      }
      setSaves((list) => list?.filter((s) => s.id !== target.id) ?? null);
      if (save?.id === target.id) {
        setSave(null);
        setDirty(true);
      }
    } finally {
      setRemoving(null);
      setBusy("");
    }
  }

  /** 미리보기의 섹션과 장 나누기. 탭이 HTML 이면 미리보기로 바꾼 뒤 잰다. root 는 그림의 바깥 틀(.dp-root, 없으면 미리보기 자체). */
  async function measure(): Promise<{ root: HTMLElement; sections: HTMLElement[]; groups: [number, number][] } | null> {
    setTab("preview");
    await nextPaint();
    const preview = previewRef.current;
    if (preview === null) {
      return null;
    }

    const root     = preview.querySelector<HTMLElement>(".dp-root") ?? preview;
    const marked   = [...root.querySelectorAll<HTMLElement>("[data-dp-section]")];
    const sections = marked.length > 0 ? marked : [...root.children].filter((el): el is HTMLElement => el instanceof HTMLElement);

    if (sections.length === 0) {
      return null;
    }

    // 장 나누기의 원본은 여기 한 곳이다. 구역 선택 목록과 내려받기가 같은 groups 를 쓴다(번호가 어긋나지 않게).
    const heights = sections.map((s) => s.offsetHeight);
    const slice   = DETAIL_PLATFORMS[platform].sliceHeight;

    return { root, sections, groups: slice === null ? splitSections(heights, DETAIL_MAX_PARTS) : packSections(heights, slice / DETAIL_SCALE) };
  }

  /**
   * 이미지 다운로드(무손실 PNG, 가로 DETAIL_WIDTH × DETAIL_SCALE).
   * 플랫폼에 sliceHeight 가 있으면(프립) 섹션 경계에서 묶어 한 장이 sliceHeight 를 넘지 않게 받고(구역이 바뀌는 곳에서 잘려 이어 붙여도 자연스럽다),
   * 없으면 섹션 경계에서 최대 DETAIL_MAX_PARTS 장으로 나눈다. only 는 장 번호(0부터).
   */
  async function runDownload(only: number | null) {
    setPick(null);
    const measured = await measure();
    if (measured === null) {
      setError("내려받을 내용이 없어요.");

      return;
    }

    try {
      await document.fonts.ready;
      const slice   = DETAIL_PLATFORMS[platform].sliceHeight;
      const heights = measured.sections.map((el) => el.offsetHeight);
      const groups  = measured.groups;
      const tallest = Math.max(...groups.map(([start, end]) => heights.slice(start, end).reduce((sum, h) => sum + h, 0)));
      const scale   = safeScale(DETAIL_WIDTH, tallest);

      let count = 0;
      const shrunk: string[] = []; // 10MB 를 넘어 줄인 장(장 번호와 줄인 가로 px)
      for (const [index, [start, end]] of groups.entries()) {
        if (only !== null && index !== only) {
          continue;
        }
        setBusy(`${index + 1} / ${groups.length}장 만드는 중…`);
        const canvas = await capturePart(measured.root, measured.sections.slice(start, end), scale);
        const pieces = slice === null ? [canvas] : splitTall(canvas, slice); // 섹션 하나가 한도보다 길 때만 2조각 이상
        for (const [sub, piece] of pieces.entries()) {
          count += 1;
          const name = `${String(index + 1).padStart(2, "0")}${pieces.length > 1 ? `-${sub + 1}` : ""}`; // 파일 번호 = 장 번호(원하는 장만 받아도 번호가 같다)
          const png  = await toPngUnderLimit(piece);
          if (png.width < piece.width) {
            shrunk.push(`${name}번 ${png.width}px`);
          }
          download(png.blob, `rotable-online-${platform}-${name}.png`);
          await new Promise((resolve) => setTimeout(resolve, 200)); // 여러 파일을 연달아 받을 때 브라우저가 놓치지 않게
        }
      }
      setNotice(`${count}장을 내려받았어요 · 가로 ${Math.round(DETAIL_WIDTH * scale)}px PNG${slice !== null ? ` · 장당 세로 ${slice}px 이하` : ""}${shrunk.length > 0 ? ` · 10MB 를 넘어 줄인 장: ${shrunk.join(", ")}` : ""}`);
    } catch {
      setError("이미지를 만들지 못했어요. 새로고침한 뒤 다시 시도해 주세요.");
    } finally {
      setBusy("");
    }
  }

  async function openPick() {
    const measured = await measure();
    if (measured === null) {
      setError("내려받을 내용이 없어요.");

      return;
    }

    // 장마다 첫 섹션의 제목으로 이름을 붙인다.
    const labels = measured.groups.map(([start, end], i) => {
      const titles = measured.sections.slice(start, end).map((s) => s.querySelector(".dp-title, h1, h2")?.textContent?.trim() ?? "").filter((t) => t !== "");

      return `${i + 1}번 장 · ${titles[0] ?? "내용"}${titles.length > 1 ? ` 외 ${titles.length - 1}개` : ""}`;
    });
    setPick({ labels, value: 0 });
  }

  const sortedSaves = [...(saves ?? [])].sort((a, b) => (saveSort === "title" ? a.title.localeCompare(b.title, "ko") : b.updatedAt.localeCompare(a.updatedAt)));
  const working     = busy !== "";

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body d-flex flex-column gap-3">
          {/* PC: 왼쪽 [플랫폼][상태] · 오른쪽 버튼 3개(▾ 메뉴가 오른쪽 끝에 맞춰 열려 왼쪽 메뉴에 가리지 않는다) / 모바일: 위아래로 쌓는다 */}
          <div className="adm-detail-bar">
          <div className="adm-detail-head">
            <div className="btn-group adm-detail-platform" role="group" aria-label="플랫폼">
              {DETAIL_PLATFORM_KEYS.map((key) => (
                <button key={key} type="button" className={"btn" + (key === platform ? " btn-primary" : "")} aria-pressed={key === platform} disabled={working} onClick={() => changePlatform(key)}>
                  {DETAIL_PLATFORMS[key].name}
                </button>
              ))}
            </div>
            <span className="text-secondary small text-truncate">
              {save ? <>편집 중 · <b>{save.title}</b></> : "새 작업"}
              {dirty ? <span className="badge bg-orange-lt ms-2">저장 안 됨</span> : null}
            </span>
          </div>

          {/* 버튼 3개만 꺼내고, 나머지는 각 버튼의 ▾ 메뉴에 둔다. 모바일은 3칸을 같은 폭으로 */}
          <div className="adm-detail-actions">
            <MenuButton
              label="저장"
              icon="device-floppy"
              tone="btn-primary"
              disabled={working}
              onMain={() => (save ? void submitSave(false, save.title) : setNameDialog({ asNew: true, value: "" }))}
              items={[{ icon: "bookmark-plus", label: "다른 이름으로 저장", onClick: () => setNameDialog({ asNew: true, value: save ? `${save.title} 복사` : "" }) }]}
            />
            <MenuButton
              label="불러오기"
              icon="folder-open"
              tone="btn-outline-primary"
              disabled={working}
              items={[
                { icon: "list-details", label: "저장 목록",      onClick: () => void openSaves() },
                { icon: "layout-board", label: "기본 틀로 새로", onClick: () => guard(() => setTemplateTick((n) => n + 1)) },
              ]}
            />
            <MenuButton
              label="다운로드"
              icon="download"
              tone="btn-dark"
              disabled={working}
              items={[
                { icon: "photo-down", label: "전체", onClick: () => void runDownload(null) },
                { icon: "list-numbers", label: "원하는 장만", onClick: () => void openPick() },
              ]}
            />
          </div>
          </div>

          {working || notice ? (
            <div className="text-secondary small" aria-live="polite">
              {working ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />{busy}</> : notice}
            </div>
          ) : null}

          {/* 사용법은 접어 둔다 */}
          <details className="adm-guide rounded border bg-light px-3 py-2 small">
            <summary>
              <span><i className="ti ti-help-circle me-1" aria-hidden="true" />사용 방법</span>
              <i className="ti ti-chevron-down adm-guide-chevron" aria-hidden="true" />
            </summary>
            <div className="mt-2">
              <div><b>1.</b> 처음이면 <b>불러오기 ▾ → 기본 틀로 새로</b>. 서비스 정책·이용권이 바뀌면 기본 틀에 바로 반영돼요.</div>
              <div><b>2.</b> <b>미리보기</b> 탭에서 글자를 눌러 고치거나, <b>HTML</b> 탭에서 코드를 고쳐요.</div>
              <div><b>3.</b> <b>저장</b>은 편집 중인 저장본을 덮어써요. 새 버전은 <b>저장 ▾ → 다른 이름으로 저장</b>.</div>
              <div><b>4.</b> 가로 {DETAIL_EXPORT_WIDTH}px 무손실 PNG 로 내려받아요. 프립은 구역 경계에서 묶어 장당 세로 {DETAIL_PLATFORMS.frip.sliceHeight}px 이하로 받고, 그 밖의 플랫폼은 섹션(<code>data-dp-section</code>) 경계에서 최대 {DETAIL_MAX_PARTS}장으로 나눠요.</div>
            </div>
          </details>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <ul className="nav nav-tabs card-header-tabs">
            <li className="nav-item">
              <button type="button" className={"nav-link" + (tab === "preview" ? " active" : "")} onClick={() => setTab("preview")}>
                <i className="ti ti-eye me-1" aria-hidden="true" />미리보기<span className="d-none d-sm-inline">에서 바로 편집</span>
              </button>
            </li>
            <li className="nav-item">
              <button type="button" className={"nav-link" + (tab === "html" ? " active" : "")} onClick={() => setTab("html")}>
                <i className="ti ti-code me-1" aria-hidden="true" />HTML<span className="d-none d-sm-inline"> 편집</span>
              </button>
            </li>
          </ul>
        </div>
        <div className="card-body">
          {/* 두 탭을 모두 그려 두고 숨기기만 한다(미리보기를 다시 만들면 편집 중인 커서가 사라진다) */}
          {/* 그림은 폭 DETAIL_WIDTH 고정. 카드가 그보다 좁으면(모바일) 화면 폭에 맞게 줄여 보여 준다. 내려받는 이미지는 원래 크기다 */}
          <div ref={frameRef} className={"dp-preview" + (tab === "preview" ? "" : " d-none")} style={{ height: fit < 1 ? previewHeight * fit : undefined }}>
            <div
              ref={previewRef}
              className="dp-editable"
              style={{ width: DETAIL_WIDTH, margin: fit < 1 ? 0 : "0 auto", transform: fit < 1 ? `scale(${fit})` : undefined, transformOrigin: "top left" }}
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              onInput={onPreviewInput}
            />
          </div>
          <div className={tab === "html" ? "" : "d-none"}>
            <textarea
              className="form-control adm-detail-code"
              value={html}
              maxLength={DETAIL_LIMITS.HTML_MAX}
              spellCheck={false}
              aria-label="상세페이지 HTML"
              onChange={(e) => {
                setHtml(e.target.value);
                setDirty(true);
              }}
            />
            <div className="text-secondary small mt-2">섹션을 나누는 기준은 <code>&lt;section data-dp-section&gt;</code> 이에요. 지우면 그 섹션이 앞 섹션과 같은 장으로 묶여요.</div>
          </div>
        </div>
      </div>

      {/* 기본 틀의 원본. 보이지 않게 그려 두고 HTML 만 가져간다 */}
      <div ref={templateRef} hidden>
        <DetailPageArtwork data={{ platform, plans, prefItems }} />
      </div>

      {nameDialog ? (
        <AdminConfirm
          open
          title={nameDialog.asNew && save ? "다른 이름으로 저장" : "저장 이름"}
          confirmText="저장"
          busy={working}
          message={
            <input
              className="form-control mt-3"
              autoFocus
              maxLength={DETAIL_LIMITS.TITLE_MAX}
              placeholder={`예: ${DETAIL_PLATFORMS[platform].name} 오픈 기념 상세페이지`}
              value={nameDialog.value}
              onChange={(e) => setNameDialog({ ...nameDialog, value: e.target.value })}
            />
          }
          onConfirm={() => (nameDialog.value.trim() === "" ? setError("저장 이름을 적어 주세요.") : void submitSave(nameDialog.asNew, nameDialog.value.trim()))}
          onClose={() => setNameDialog(null)}
        />
      ) : null}

      {saves !== null ? (
        <AdminDialog title="저장 목록" onClose={() => setSaves(null)}>
          <div className="text-start mt-3">
            <div className="d-flex justify-content-end mb-2">
              <select className="form-select form-select-sm w-auto" value={saveSort} aria-label="정렬" onChange={(e) => setSaveSort(e.target.value as SaveSort)}>
                {SAVE_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            {sortedSaves.length === 0 ? (
              <div className="text-center text-secondary py-4">아직 저장한 상세페이지가 없어요.</div>
            ) : (
              <div className="list-group">
                {sortedSaves.map((s) => (
                  <div key={s.id} className={"list-group-item d-flex flex-wrap align-items-center gap-2" + (save?.id === s.id ? " active" : "")}>
                    <div className="flex-fill" style={{ minWidth: 0 }}>
                      <div className="fw-bold text-truncate">
                        <span className="badge bg-pink-lt me-1">{DETAIL_PLATFORMS[s.platform].name}</span>{s.title}
                      </div>
                      <div className="small text-secondary">{formatDateTime(new Date(s.updatedAt))} · {s.adminName ?? "지워진 관리자"}</div>
                    </div>
                    <button type="button" className="btn btn-sm btn-primary" disabled={working} onClick={() => guard(() => void loadSave(s.id))}>불러오기</button>
                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={working} onClick={() => setRemoving(s)}>삭제</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </AdminDialog>
      ) : null}

      <AdminConfirm
        open={removing !== null}
        danger
        title="저장본을 삭제할까요?"
        message={removing ? `"${removing.title}"을 지우면 되돌릴 수 없어요.` : undefined}
        confirmText="삭제"
        busy={working}
        onConfirm={() => removing && void removeSave(removing)}
        onClose={() => setRemoving(null)}
      />

      <AdminConfirm
        open={discard !== null}
        title="저장하지 않은 내용이 있어요"
        message="계속하면 지금 고친 내용이 사라져요."
        confirmText="계속"
        onConfirm={() => {
          const action = discard;
          setDiscard(null);
          action?.();
        }}
        onClose={() => setDiscard(null)}
      />

      {pick ? (
        <AdminConfirm
          open
          title="내려받을 장 고르기"
          confirmText="다운로드"
          message={
            <select className="form-select mt-3" value={pick.value} aria-label="장 번호" onChange={(e) => setPick({ ...pick, value: Number(e.target.value) })}>
              {pick.labels.map((label, i) => <option key={label} value={i}>{label}</option>)}
            </select>
          }
          onConfirm={() => void runDownload(pick.value)}
          onClose={() => setPick(null)}
        />
      ) : null}

      <AdminAlert open={error !== null} tone="danger" title="확인해 주세요" message={error ?? undefined} onClose={() => setError(null)} />
    </div>
  );
}
