import type { ResearchLibraryCategory } from "@/types/thesis";

export const VALID_LIBRARY_CATEGORIES: ResearchLibraryCategory[] = [
  "PAPER",
  "THESIS",
  "DATASET",
  "TOOL",
  "BOOK",
  "OTHER",
];

export const LIBRARY_CATEGORY_META: Record<
  ResearchLibraryCategory,
  { label: string; short: string; badgeClass: string }
> = {
  PAPER: {
    label: "บทความวิจัย / วารสาร",
    short: "บทความวิจัย",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  THESIS: {
    label: "วิทยานิพนธ์ / ดุษฎีนิพนธ์อ้างอิง",
    short: "วิทยานิพนธ์",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-700",
  },
  DATASET: {
    label: "ชุดข้อมูล / โค้ดวิจัย",
    short: "ชุดข้อมูล/โค้ด",
    badgeClass: "border-teal-200 bg-teal-50 text-teal-700",
  },
  TOOL: {
    label: "เครื่องมือ / คู่มือ / Template",
    short: "เครื่องมือ",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  BOOK: {
    label: "หนังสือ / ตำราวิชาการ",
    short: "หนังสือ/ตำรา",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  OTHER: {
    label: "เอกสารอ้างอิงอื่นๆ",
    short: "อื่นๆ",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

export function normalizeLibraryCategory(raw: unknown): ResearchLibraryCategory {
  if (
    typeof raw === "string" &&
    VALID_LIBRARY_CATEGORIES.includes(raw as ResearchLibraryCategory)
  ) {
    return raw as ResearchLibraryCategory;
  }
  return "PAPER";
}

export function parseLibraryTags(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[,،]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
}

export function getLibraryShareMeta(item: {
  isShared: boolean;
  shareToMaster: boolean;
  shareToDoctoral: boolean;
}): { label: string; badgeClass: string } {
  if (!item.isShared || (!item.shareToMaster && !item.shareToDoctoral)) {
    return {
      label: "ส่วนตัว (เฉพาะฉัน)",
      badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }
  if (item.shareToMaster && item.shareToDoctoral) {
    return {
      label: "แชร์ส่วนกลาง: ป.โท & ป.เอก",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (item.shareToMaster) {
    return {
      label: "แชร์ส่วนกลาง: เฉพาะ ป.โท",
      badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
    };
  }
  return {
    label: "แชร์ส่วนกลาง: เฉพาะ ป.เอก",
    badgeClass: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800",
  };
}

export function getUrlHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
