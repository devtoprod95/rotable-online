/**
 * 브라우저에서 사진을 긴 변 1600px 이하의 JPEG 로 줄인다. (휴대폰 원본은 5MB 를 넘기 쉽다)
 * EXIF 회전은 createImageBitmap 의 from-image 옵션으로 반영한다.
 */
const MAX_SIDE = 1600;

export async function resizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale  = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));

  const canvas  = document.createElement("canvas");
  canvas.width  = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지 변환 실패"))), "image/jpeg", 0.85);
  });
}
