import devices from "@/features/pwa/domain/splash-devices.json";

/**
 * iOS PWA 시작 화면 목록(metadata.appleWebApp.startupImage). 기기 목록의 원본은 splash-devices.json 이고,
 * 이미지는 scripts/make-splash.mjs 가 같은 목록으로 만든다(public/splash). 기기를 추가하면 json 을 고치고 스크립트를 다시 돌린다.
 * 안드로이드는 매니페스트의 background_color(SPLASH_BACKGROUND)·아이콘·이름으로 시작 화면을 자동으로 만든다.
 */
export const SPLASH_BACKGROUND = "#fff5fa"; // 시작 화면 바탕(연한 분홍). 매니페스트 background_color 와 iOS 이미지 가운데 색이 같다

export function splashImages(kind: "member" | "admin"): { url: string; media: string }[] {
  return devices.map((d) => ({
    url:   `/splash/${kind}-${d.w * d.dpr}x${d.h * d.dpr}.png`,
    media: `(device-width: ${d.w}px) and (device-height: ${d.h}px) and (-webkit-device-pixel-ratio: ${d.dpr}) and (orientation: portrait)`,
  }));
}
