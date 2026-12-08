import { LIMITS } from "@/features/member/domain/member-options";

/**
 * 브라우저에서 사진을 JPEG 로 줄여 한 장이 LIMITS.PHOTO_MAX_BYTES(1MB) 이하가 되게 한다. 서버도 같은 값으로 확인한다.
 * 먼저 긴 변 1600px·화질 0.85 로 만들고(대부분 여기서 300KB~1MB), 넘으면 화질을 조금씩, 그래도 넘으면 크기를 줄인다.
 * 휴대폰 화면(가로 약 1170px)에서 보기에는 1600px·0.8 정도까지 차이가 거의 없다. EXIF 회전은 createImageBitmap 의 from-image 로 반영한다.
 */
const TARGET_BYTES = LIMITS.PHOTO_MAX_BYTES - 32 * 1024; // 요청에 붙는 여유분을 남긴다
const STEPS: { side: number; quality: number }[] = [
  { side: 1600, quality: 0.85 },
  { side: 1600, quality: 0.78 },
  { side: 1600, quality: 0.7 },
  { side: 1280, quality: 0.75 },
  { side: 1080, quality: 0.72 },
  { side: 900,  quality: 0.7 },
];

function encode(bitmap: ImageBitmap, side: number, quality: number): Promise<Blob> {
  const scale  = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");

  canvas.width  = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지 변환 실패"))), "image/jpeg", quality);
  });
}

/** 올리는 파일(File)과 다시 등록할 때 불러온 기존 사진(Blob)을 모두 받는다. */
export async function resizeImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });

  try {
    let blob = await encode(bitmap, STEPS[0].side, STEPS[0].quality);
    for (const step of STEPS.slice(1)) {
      if (blob.size <= TARGET_BYTES) {
        break;
      }
      blob = await encode(bitmap, step.side, step.quality);
    }

    return blob;
  } finally {
    bitmap.close();
  }
}
