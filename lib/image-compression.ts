export interface CompressedImageResult {
  id: string;
  fileName: string;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  mimeType: string;
}

const MAX_DIMENSION = 1440;
const WEBP_QUALITY = 0.78;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ไม่สามารถแปลงข้อมูลรูปภาพได้'));
      }
    };
    reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดระหว่างอ่านไฟล์รูปภาพ'));
    reader.readAsDataURL(blob);
  });
}

function loadImageFromFile(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`ไม่สามารถเปิดไฟล์ ${file.name} ได้`));
    };
    img.src = objectUrl;
  });
}

function canvasToCompressedBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImageToWebP(file: File): Promise<CompressedImageResult> {
  const loaded = await loadImageFromFile(file);

  try {
    const srcW = loaded.width;
    const srcH = loaded.height;
    const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('เบราว์เซอร์ไม่รองรับการย่อขนาดรูปภาพ');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    loaded.draw(ctx, targetW, targetH);

    let blob = await canvasToCompressedBlob(canvas, 'image/webp', WEBP_QUALITY);
    let outputMime = 'image/webp';

    if (!blob || blob.type !== 'image/webp') {
      const jpegBlob = await canvasToCompressedBlob(canvas, 'image/jpeg', 0.8);
      if (jpegBlob) {
        blob = jpegBlob;
        outputMime = 'image/jpeg';
      }
    }

    if (!blob) {
      throw new Error('ไม่สามารถบีบอัดไฟล์รูปภาพได้');
    }

    const dataUrl = await blobToDataUrl(blob);

    return {
      id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fileName: file.name,
      dataUrl,
      originalBytes: file.size,
      compressedBytes: blob.size,
      width: targetW,
      height: targetH,
      mimeType: outputMime,
    };
  } finally {
    loaded.cleanup();
  }
}
