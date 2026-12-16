import { DETAIL_MAX_BYTES, DETAIL_SCALE } from "@/features/marketing/domain/detail-page";

/**
 * 상세페이지를 PNG 로 저장하는 브라우저 쪽 도구(DetailPageBuilder 가 쓴다): 글꼴 넣기, 캔버스 한도 안의 배율, 섹션 단위 캡처, 긴 장 나누기, 내려받기.
 * 브라우저에서만 돈다(document·canvas 를 쓴다).
 */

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
export function safeScale(cssWidth: number, cssHeight: number): number {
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
export async function toPngUnderLimit(canvas: HTMLCanvasElement): Promise<{ blob: Blob; width: number }> {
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
export async function capturePart(root: HTMLElement, sections: HTMLElement[], scale: number): Promise<HTMLCanvasElement> {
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

    const { domToCanvas } = await import("modern-screenshot"); // 이미지 만들기를 누를 때만 불러온다

    return await domToCanvas(shell, { scale, backgroundColor: "#ffffff", font: { cssText: await fontCssFor(shell) } });
  } finally {
    holder.remove();
  }
}

/** 캔버스가 maxHeight(px)보다 길면 같은 높이로 나눠 돌려준다(섹션 하나가 아주 길 때만). 5000 + 자투리 대신 고르게 나눠 아주 짧은 장이 생기지 않게 한다. */
export function splitTall(canvas: HTMLCanvasElement, maxHeight: number): HTMLCanvasElement[] {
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

export function download(blob: Blob, name: string) {
  const url     = URL.createObjectURL(blob);
  const link    = document.createElement("a");
  link.href     = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 화면이 한 번 그려질 때까지 기다린다(탭을 바꾼 직후 높이를 재기 위해). */
export const nextPaint = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
