import "server-only";

/**
 * 사진 썸네일. 목록의 작은 사진이 원본(최대 1MB)을 통째로 받지 않게 서버가 줄여서 준다.
 * 허용 너비(THUMB_WIDTHS)만 만들고, 만든 것은 서버 메모리에 조금(THUMB_CACHE_MAX 장) 보관한다. 접근 권한 확인은 호출한 쪽(/api/photos/[id])이 먼저 하므로 보관본이 권한을 우회하지 않는다.
 * 사진은 한 번 올리면 같은 id 로 바뀌지 않는다(바꾸면 새 id). sharp 를 쓸 수 없는 환경이면 null 을 돌려주고, 호출한 쪽이 원본을 준다.
 */
export const THUMB_WIDTHS = [96, 240, 480, 960] as const;

const THUMB_CACHE_MAX = 300;

const globalForThumb = globalThis as unknown as { thumbCache?: Map<string, Uint8Array> };
const cache          = (): Map<string, Uint8Array> => (globalForThumb.thumbCache ??= new Map());

/** ?w= 값을 허용 너비로. 허용하지 않는 값이면 null(원본). */
export const parseThumbWidth = (raw: string | null): number | null => THUMB_WIDTHS.find((w) => String(w) === raw) ?? null;

export const readCachedThumb = (photoId: number, width: number): Uint8Array | undefined => cache().get(`${photoId}:${width}`);

/** 원본을 줄여 JPEG 로 만든다(휴대폰 사진의 회전 정보를 적용). 실패하면 null. */
export async function makeThumb(photoId: number, width: number, original: Uint8Array): Promise<Uint8Array | null> {
  try {
    const { default: sharp } = await import("sharp");
    const out                = new Uint8Array(await sharp(original).rotate().resize({ width, withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer());
    const store              = cache();

    if (store.size >= THUMB_CACHE_MAX) {
      store.delete(store.keys().next().value as string); // 가장 오래 전에 넣은 것부터 지운다
    }

    store.set(`${photoId}:${width}`, out);

    return out;
  } catch {
    return null;
  }
}
