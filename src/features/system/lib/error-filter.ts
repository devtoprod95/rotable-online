/** 화면 오류 걸러내기 규칙. 브라우저(reportClientError)와 서버(/api/errors) 양쪽이 같은 규칙을 쓴다. */

/**
 * 고장이 아닌 화면 오류: 배포 직후 예전 화면이 새 파일을 못 불러옴(새로고침하면 풀림), 브라우저 확장 프로그램, 네트워크가 잠시 끊김,
 * 브라우저 자체 경고(ResizeObserver), Next 의 흐름 제어 신호(리다이렉트·404).
 */
const IGNORABLE = [
  /ChunkLoadError/i,
  /Loading (CSS )?chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /ResizeObserver loop/i,
  /^Failed to fetch$/i,
  /NetworkError when attempting to fetch/i,
  /Load failed/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
  /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR)/,
];

export function isIgnorableClientError(error: Error & { digest?: string }): boolean {
  const text = `${error.name}: ${error.message}\n${error.stack ?? ""}`;

  return IGNORABLE.some((pattern) => pattern.test(text)) || (error.digest ?? "").startsWith("NEXT_");
}
