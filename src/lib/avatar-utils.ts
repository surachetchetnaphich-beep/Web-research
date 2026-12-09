export const MAX_AVATAR_DATA_URL_LENGTH = 60_000; // ~44 KB binary ceiling
export const MAX_RAW_AVATAR_FILE_BYTES = 8 * 1024 * 1024; // 8 MB raw file limit before client compression
export const AVATAR_TARGET_SIZE_PX = 160;

const SAFE_AVATAR_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

/**
 * Server-safe validator for user profile avatar Data URLs.
 * Explicitly disallows SVG/HTML/arbitrary schemes to prevent XSS and bounds storage size.
 */
export function validateAvatarDataUrl(raw: unknown): {
  avatarUrl: string | null;
  error?: string;
} {
  if (raw === null || raw === undefined) {
    return { avatarUrl: null };
  }
  if (typeof raw !== "string") {
    return { avatarUrl: null, error: "รูปแบบข้อมูลรูปโปรไฟล์ไม่ถูกต้อง" };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { avatarUrl: null };
  }

  if (trimmed.length > MAX_AVATAR_DATA_URL_LENGTH) {
    return {
      avatarUrl: null,
      error: "ขนาดรูปโปรไฟล์ใหญ่เกินกำหนด กรุณาเลือกรูปใหม่อีกครั้ง",
    };
  }

  if (!SAFE_AVATAR_DATA_URL_REGEX.test(trimmed)) {
    return {
      avatarUrl: null,
      error: "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น",
    };
  }

  return { avatarUrl: trimmed };
}

export function estimateDataUrlKb(dataUrl?: string | null): number {
  if (!dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx < 0) return 0;
  const b64Len = dataUrl.length - commaIdx - 1;
  return Math.max(1, Math.round((b64Len * 3) / 4 / 1024));
}

/**
 * Client-side image compressor: center-crops any uploaded photo into a 160x160 square
 * and encodes as compact WebP (falling back to JPEG) so each avatar is only ~4-12 KB.
 */
export async function compressImageFileToAvatar(file: File): Promise<string> {
  if (!file.type || !file.type.startsWith("image/")) {
    throw new Error("กรุณาเลือกไฟล์รูปภาพ (JPG, PNG หรือ WebP)");
  }
  if (file.type === "image/svg+xml") {
    throw new Error("ไม่รองรับไฟล์ SVG กรุณาใช้รูปภาพ JPG, PNG หรือ WebP");
  }
  if (file.size > MAX_RAW_AVATAR_FILE_BYTES) {
    throw new Error("ไฟล์ต้นฉบับมีขนาดเกิน 8 MB กรุณาเลือกรูปที่มีขนาดเล็กลง");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองไฟล์อื่น"));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error("ไม่สามารถอ่านขนาดรูปภาพได้");
    }

    // Center-crop to square
    const cropSize = Math.min(srcW, srcH);
    const sx = Math.floor((srcW - cropSize) / 2);
    const sy = Math.floor((srcH - cropSize) / 2);

    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_TARGET_SIZE_PX;
    canvas.height = AVATAR_TARGET_SIZE_PX;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("เบราว์เซอร์ไม่รองรับการย่อรูปภาพ");
    }

    // Fill crisp white background in case PNG has transparency
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, AVATAR_TARGET_SIZE_PX, AVATAR_TARGET_SIZE_PX);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      sx,
      sy,
      cropSize,
      cropSize,
      0,
      0,
      AVATAR_TARGET_SIZE_PX,
      AVATAR_TARGET_SIZE_PX
    );

    // Prefer WebP for smallest size; fallback to JPEG if browser does not encode WebP
    const qualities = [0.82, 0.7, 0.55];
    for (const q of qualities) {
      const webp = canvas.toDataURL("image/webp", q);
      if (
        webp.startsWith("data:image/webp;base64,") &&
        webp.length <= MAX_AVATAR_DATA_URL_LENGTH
      ) {
        return webp;
      }
      const jpeg = canvas.toDataURL("image/jpeg", q);
      if (
        jpeg.startsWith("data:image/jpeg;base64,") &&
        jpeg.length <= MAX_AVATAR_DATA_URL_LENGTH
      ) {
        return jpeg;
      }
    }

    throw new Error("ไม่สามารถบีบอัดรูปภาพให้อยู่ในขนาดที่กำหนดได้ กรุณาลองรูปอื่น");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
