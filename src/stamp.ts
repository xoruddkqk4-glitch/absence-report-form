/**
 * 담임 도장 이미지 처리 — 올린 PNG·JPG·WebP 그림을 크기 줄이기 · 흰 배경 투명화 · 여백 잘라내기를 거쳐
 * HWPX 에 넣을 수 있는 투명 PNG(base64) 로 바꾼다.
 */

const MAX_SIZE = 300;
const CROP_PAD = 4;

/** File 을 브라우저 메모리용 Data URL 로 읽는다. */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('이미지 파일을 읽지 못했습니다.'));
    };
    reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지 형식을 열 수 없습니다. PNG·JPG·WebP 파일을 골라 주세요.'));
    img.src = src;
  });
}

/**
 * 도장 이미지를 최대 300×300 PNG(base64) 로 변환한다.
 * removeWhiteBg 가 참이면 밝은 무채색 바탕을 부드럽게 투명하게 만들고, 남은 그림 둘레의 빈 여백을 잘라낸다.
 */
export async function processStampImage(source: Blob | string, removeWhiteBg: boolean): Promise<string> {
  const objectUrl = typeof source === 'string' ? null : URL.createObjectURL(source);
  try {
    const img = await loadImage(objectUrl ?? (source as string));
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (naturalW <= 0 || naturalH <= 0) throw new Error('이미지 크기를 읽지 못했습니다.');

    const scale = Math.min(1, MAX_SIZE / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('캔버스를 열지 못했습니다.');
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const { data } = imageData;

    if (removeWhiteBg) {
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const min = Math.min(r, g, b);
        const sat = Math.max(r, g, b) - min;
        if (min >= 230 && sat < 35) data[i + 3] = 0;
        else if (min >= 195 && sat < 45) data[i + 3] = Math.round(a * (230 - min) / 35);
      }
      ctx.putImageData(imageData, 0, 0);
    }

    // 투명한 바깥 여백을 잘라내어 (인) 자리에 도장이 작아지지 않게 한다.
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (data[(y * width + x) * 4 + 3] <= 12) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < minX || maxY < minY) {
      throw new Error('도장 그림을 읽지 못했습니다. 다른 이미지를 선택해 주세요.');
    }

    const cropX = Math.max(0, minX - CROP_PAD);
    const cropY = Math.max(0, minY - CROP_PAD);
    const cropW = Math.min(width, maxX + 1 + CROP_PAD) - cropX;
    const cropH = Math.min(height, maxY + 1 + CROP_PAD) - cropY;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cropW;
    outCanvas.height = cropH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('캔버스를 열지 못했습니다.');
    outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    const dataUrl = outCanvas.toDataURL('image/png');
    const prefix = 'data:image/png;base64,';
    if (!dataUrl.startsWith(prefix)) throw new Error('PNG 이미지로 변환하지 못했습니다.');
    return dataUrl.slice(prefix.length);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
