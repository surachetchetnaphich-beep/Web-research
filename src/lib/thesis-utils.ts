export interface ChapterProgress {
  chapter1: number;
  chapter2: number;
  chapter3: number;
  chapter4: number;
  chapter5: number;
}

export const CHAPTER_LABELS = [
  { key: "chapter1" as const, short: "บทที่ 1", full: "บทที่ 1 บทนำ" },
  { key: "chapter2" as const, short: "บทที่ 2", full: "บทที่ 2 เอกสารและงานวิจัยที่เกี่ยวข้อง" },
  { key: "chapter3" as const, short: "บทที่ 3", full: "บทที่ 3 วิธีดำเนินการวิจัย" },
  { key: "chapter4" as const, short: "บทที่ 4", full: "บทที่ 4 ผลการวิจัยและการอภิปรายผล" },
  { key: "chapter5" as const, short: "บทที่ 5", full: "บทที่ 5 สรุปผลและข้อเสนอแนะ" },
];

export function calculateAverageProgress(p: ChapterProgress): number {
  const sum =
    (p.chapter1 || 0) +
    (p.chapter2 || 0) +
    (p.chapter3 || 0) +
    (p.chapter4 || 0) +
    (p.chapter5 || 0);
  return Math.round(sum / 5);
}

export function clampPercentage(value: unknown): number {
  const num = Number(value);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function formatThaiDateTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date) + " น."
  );
}

export function formatThaiDate(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function isHttpUrl(value?: string | null): boolean {
  if (!value) return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function getMeetingTypeMeta(type?: string | null): {
  label: string;
  badgeClass: string;
} {
  if (type === "ONLINE") {
    return {
      label: "Online",
      badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    };
  }
  return {
    label: "In-Class",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
}

export function getProgressColor(percent: number): string {
  if (percent >= 80) return "bg-emerald-500";
  if (percent >= 50) return "bg-indigo-500";
  if (percent >= 25) return "bg-amber-500";
  return "bg-rose-400";
}

export function getProgressTextColor(percent: number): string {
  if (percent >= 80) return "text-emerald-700";
  if (percent >= 50) return "text-indigo-700";
  if (percent >= 25) return "text-amber-700";
  return "text-rose-600";
}

export function getStatusMeta(status: string): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "COMPLETED":
      return {
        label: "พร้อมสอบ / เสร็จสมบูรณ์",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "NEEDS_ATTENTION":
      return {
        label: "ต้องติดตามใกล้ชิด",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        dotClass: "bg-amber-500",
      };
    case "AT_RISK":
      return {
        label: "ล่าช้ากว่าแผน",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        dotClass: "bg-rose-500",
      };
    case "ON_TRACK":
    default:
      return {
        label: "ตามแผนที่กำหนด",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
        dotClass: "bg-sky-500",
      };
  }
}
