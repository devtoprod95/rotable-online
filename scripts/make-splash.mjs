import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// 한글 문구용 글꼴: scripts/fonts 의 Pretendard(SIL OFL, 서비스 화면과 같은 글꼴). 서버에 한글 글꼴이 없어도 되도록
// fontconfig 설정을 임시로 만들어 이 폴더만 읽게 한다. sharp 를 불러오기 전에 정해야 해서 sharp 는 아래에서 불러온다.
const fontConf = join(mkdtempSync(join(tmpdir(), "splash-")), "fonts.conf");
writeFileSync(fontConf, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${resolve("scripts/fonts")}</dir><cachedir>${tmpdir()}/splash-fc</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE = fontConf;
const { default: sharp } = await import("sharp");

/**
 * iOS PWA 시작 화면(apple-touch-startup-image). iOS 는 매니페스트로 시작 화면을 만들지 않아, 기기 화면 크기마다 이미지를 따로 걸어야 한다.
 * 기기 목록의 원본은 src/features/pwa/domain/splash-devices.json(레이아웃 metadata 도 같은 파일을 읽는다). 세로 화면만 만든다.
 * 디자인: 위 흰색 → 아래 연한 분홍 그라데이션, 가운데 젤리 로고, 아래 앱 이름 + 한 줄 소개(회원) 또는 ADMIN 알약 + 운영진 전용(관리자).
 * 회원 한 줄 소개는 SITE_TAGLINE(src/features/site/domain/site.ts)을 그대로 읽는다.
 * 안드로이드는 매니페스트(background_color + 아이콘 + 이름)로 시작 화면을 자동으로 만들므로 이미지가 필요 없다.
 * 실행: node scripts/make-splash.mjs → public/splash/{member|admin}-{가로}x{세로}.png
 */
const devices = JSON.parse(readFileSync("src/features/pwa/domain/splash-devices.json", "utf8"));
const PINK    = "#ff2d8a";
const FONT    = "Pretendard";
const TAGLINE = readFileSync("src/features/site/domain/site.ts", "utf8").match(/SITE_TAGLINE\s*=\s*"([^"]+)"/)[1];

async function make(kind, width, height) {
  const short   = Math.min(width, height);
  const logo    = Math.round(short * 0.34);
  const logoTop = Math.round(height * 0.5 - logo * 0.72);
  const below   = logoTop + logo + Math.round(short * 0.07);
  const font    = Math.round(short * 0.075);
  const band    = Math.round(short * 0.1);

  const small = Math.round(font * 0.5);
  const label = kind === "member"
    ? `<text x="50%" y="${below + font * 0.8}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${font}" fill="${PINK}" letter-spacing="${font * 0.01}">Rotable Online</text>
       <text x="50%" y="${below + font * 0.8 + small * 2.1}" text-anchor="middle" font-family="${FONT}" font-weight="600" font-size="${small}" fill="#9b6b82" letter-spacing="${small * 0.02}">${TAGLINE}</text>`
    : `<rect x="${(width - short * 0.42) / 2}" y="${below}" width="${short * 0.42}" height="${band}" rx="${band / 2}" fill="#111111"/>
       <text x="50%" y="${below + band / 2}" dy="0.36em" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${band * 0.55}" fill="#ffffff" letter-spacing="${band * 0.06}">ADMIN</text>
       <text x="50%" y="${below + band + small * 2}" text-anchor="middle" font-family="${FONT}" font-weight="600" font-size="${small}" fill="#9b6b82">운영진 전용 관리자</text>`;

  const background = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/>
        <stop offset="0.55" stop-color="#fff5fa"/>
        <stop offset="1" stop-color="#ffe0ef"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.5" cy="${(logoTop + logo / 2) / height}" r="0.45">
        <stop offset="0" stop-color="#ffd1e6" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#ffd1e6" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)"/>
    <rect width="100%" height="100%" fill="url(#glow)"/>
    ${label}
  </svg>`);

  const logoBuf = await sharp("public/rotable-logo.png").trim().resize(logo, logo, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();

  await sharp(background)
    .composite([{ input: logoBuf, top: logoTop, left: Math.round((width - logo) / 2) }])
    .png({ compressionLevel: 9, palette: true, quality: 90, dither: 1 }) // 팔레트 PNG: 그라데이션이라 일반 PNG 는 장당 수백 KB 가 된다
    .toFile(`public/splash/${kind}-${width}x${height}.png`);
}

for (const kind of ["member", "admin"]) {
  for (const d of devices) {
    await make(kind, d.w * d.dpr, d.h * d.dpr);
  }
}
console.log("ok");
