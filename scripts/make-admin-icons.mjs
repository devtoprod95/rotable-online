import sharp from "sharp";

// 관리자 로고·앱 아이콘: 기존 로고(public/rotable-logo.png, 투명 배경, 고해상도)를 그대로 두고 아래에 검정 "ADMIN" 알약만 더한다. 배경은 투명이다.
async function make(size, out) {
  const logo = Math.round(size * 0.78);
  const band = Math.round(size * 0.2);
  const font = Math.round(size * 0.13);
  const top  = size - band - Math.round(size * 0.01);
  const pill = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect x="${size * 0.16}" y="${top}" width="${size * 0.68}" height="${band}" rx="${band / 2}" fill="#111111"/>
    <text x="50%" y="${top + band / 2}" dy="0.36em" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="800" font-size="${font}" fill="#ffffff" letter-spacing="${size * 0.01}">ADMIN</text>
  </svg>`);
  const logoBuf = await sharp("public/rotable-logo.png").trim().resize(logo, logo, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();

  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: logoBuf, top: 0, left: Math.round((size - logo) / 2) }, { input: pill, top: 0, left: 0 }])
    .png()
    .toFile(out);
}

await make(512, "public/admin-icon-512.png");
await make(192, "public/admin-icon-192.png");
await make(180, "public/admin-apple-touch-icon.png");
await make(128, "public/images/admin-logo.png"); // 관리자 화면 로고(AdminBrand)
await make(48, "public/admin-favicon-48.png");   // 관리자 화면 파비콘(브라우저 탭)
await make(32, "public/admin-favicon-32.png");
console.log("ok");
