import type {
  AnnouncementBarConfig,
  AnnouncementBarMode,
  AnnouncementBarTone,
  TargetDegree,
} from "@/types/thesis";
import { normalizeSafeHttpUrl } from "@/lib/thesis-utils";

export const MAX_ANNOUNCEMENT_QUOTES = 20;

export const DEFAULT_RESEARCH_QUOTES: string[] = [
  "งานวิจัยที่ดีไม่จำเป็นต้องสมบูรณ์แบบตั้งแต่วันแรก แค่เขียนเพิ่มวันละ 1 ย่อหน้า คุณก็เข้าใกล้เส้นชัยอีกก้าวแล้ว",
  "ทุกข้อเสนอแนะจากอาจารย์ คือทางลัดที่ทำให้งานวิจัยของคุณแข็งแรงและพร้อมสอบมากยิ่งขึ้น",
  "บทที่ 1 คือจุดเริ่มต้น บทที่ 3 คือหัวใจ และความสม่ำเสมอคือพลังที่จะพาคุณไปถึงบทที่ 5",
  "การติดขัดระหว่างทำวิจัยเป็นเรื่องปกติของนักวิจัยทุกคน — พักหายใจ คุยกับอาจารย์หรือ Mentor แล้วไปต่อกัน",
  "วิทยานิพนธ์ที่เสร็จสมบูรณ์ ย่อมดีกว่าวิทยานิพนธ์ที่สมบูรณ์แบบแต่ยังอยู่ในจินตนาการ",
  "ข้อมูลที่วิเคราะห์ยากวันนี้ จะกลายเป็นองค์ความรู้ใหม่และความภูมิใจของคุณในวันสอบป้องกัน",
  "ความคืบหน้าทีละ 5–10% อย่างต่อเนื่อง ชนะการเร่งทำโค้งสุดท้ายเสมอ — สู้ไปด้วยกันนะ!",
  "อย่าเปรียบเทียบความเร็วของตัวเองกับใคร จงเทียบกับงานของตัวเองเมื่อสัปดาห์ที่แล้วก็พอ",
  "การอ่านงานวิจัยเพิ่มวันละ 1 บทความ วันนี้ดูเล็กน้อย แต่ครบเดือนคุณจะมองเห็นกรอบแนวคิดได้คมชัดขึ้นมาก",
  "คุณไม่ได้เดินเส้นทางวิจัยนี้เพียงลำพัง — มีอาจารย์ที่ปรึกษาและพี่เลี้ยงวิจัย (Mentor) พร้อมเดินเคียงข้างเสมอ",
];

export const DEFAULT_ANNOUNCEMENT_BAR: AnnouncementBarConfig = {
  enabled: true,
  mode: "QUOTES",
  tone: "indigo",
  message: "",
  linkUrl: null,
  linkLabel: "ดูรายละเอียด",
  targetDegree: "ALL",
  dismissible: true,
  quotes: [...DEFAULT_RESEARCH_QUOTES],
  rotateSeconds: 12,
};

export const ANNOUNCEMENT_BAR_TONE_OPTIONS: {
  key: AnnouncementBarTone;
  label: string;
  swatchClass: string;
  barClass: string;
  badgeClass: string;
  linkClass: string;
  iconBtnClass: string;
}[] = [
  {
    key: "indigo",
    label: "น้ำเงินวิชาการ (กำลังใจ / แจ้งข่าว)",
    swatchClass: "bg-indigo-600",
    barClass:
      "bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 text-white border-b border-indigo-700/40 dark:from-indigo-900 dark:via-indigo-900 dark:to-violet-900 dark:border-indigo-700/50",
    badgeClass: "bg-white/20 text-white border-white/25",
    linkClass:
      "bg-white/15 hover:bg-white/25 text-white border border-white/30",
    iconBtnClass: "text-white/80 hover:text-white hover:bg-white/15",
  },
  {
    key: "emerald",
    label: "เขียวสดใส (พลังบวก / ข่าวดี)",
    swatchClass: "bg-emerald-600",
    barClass:
      "bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 text-white border-b border-emerald-700/40 dark:from-emerald-900 dark:via-teal-900 dark:to-emerald-900 dark:border-emerald-700/50",
    badgeClass: "bg-white/20 text-white border-white/25",
    linkClass:
      "bg-white/15 hover:bg-white/25 text-white border border-white/30",
    iconBtnClass: "text-white/80 hover:text-white hover:bg-white/15",
  },
  {
    key: "amber",
    label: "เหลืองอำพัน (เตือนเดดไลน์ / นัดหมาย)",
    swatchClass: "bg-amber-500",
    barClass:
      "bg-gradient-to-r from-amber-500 via-amber-500 to-orange-500 text-amber-950 border-b border-amber-600/30 dark:from-amber-900/95 dark:via-amber-900/95 dark:to-orange-900/95 dark:text-amber-50 dark:border-amber-700/50",
    badgeClass:
      "bg-amber-950/15 text-amber-950 border-amber-950/20 dark:bg-white/15 dark:text-amber-50 dark:border-white/20",
    linkClass:
      "bg-amber-950/15 hover:bg-amber-950/25 text-amber-950 border border-amber-950/25 dark:bg-white/15 dark:hover:bg-white/25 dark:text-amber-50 dark:border-white/25",
    iconBtnClass:
      "text-amber-950/75 hover:text-amber-950 hover:bg-amber-950/10 dark:text-amber-100/80 dark:hover:text-white dark:hover:bg-white/15",
  },
  {
    key: "rose",
    label: "แดงด่วน (ประกาศเร่งด่วนมาก)",
    swatchClass: "bg-rose-600",
    barClass:
      "bg-gradient-to-r from-rose-600 via-rose-600 to-pink-600 text-white border-b border-rose-700/40 dark:from-rose-900 dark:via-rose-900 dark:to-pink-900 dark:border-rose-700/50",
    badgeClass: "bg-white/20 text-white border-white/25",
    linkClass:
      "bg-white/15 hover:bg-white/25 text-white border border-white/30",
    iconBtnClass: "text-white/80 hover:text-white hover:bg-white/15",
  },
];

export function getAnnouncementBarTone(tone?: string | null) {
  return (
    ANNOUNCEMENT_BAR_TONE_OPTIONS.find((t) => t.key === tone) ||
    ANNOUNCEMENT_BAR_TONE_OPTIONS[0]
  );
}

const VALID_MODES: AnnouncementBarMode[] = ["QUOTES", "URGENT"];
const VALID_TONES: AnnouncementBarTone[] = ["indigo", "emerald", "amber", "rose"];
const VALID_DEGREES: TargetDegree[] = ["ALL", "MASTER", "DOCTORAL"];

export function parseAnnouncementBarConfig(
  raw?: string | null
): AnnouncementBarConfig {
  if (!raw || typeof raw !== "string") {
    return {
      ...DEFAULT_ANNOUNCEMENT_BAR,
      quotes: [...DEFAULT_RESEARCH_QUOTES],
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ...DEFAULT_ANNOUNCEMENT_BAR,
        quotes: [...DEFAULT_RESEARCH_QUOTES],
      };
    }

    const obj = parsed as Record<string, unknown>;
    const quotesRaw = Array.isArray(obj.quotes)
      ? obj.quotes
          .map((q) => String(q ?? "").trim().slice(0, 280))
          .filter(Boolean)
          .slice(0, MAX_ANNOUNCEMENT_QUOTES)
      : [...DEFAULT_RESEARCH_QUOTES];

    const rotateNum = Number(obj.rotateSeconds);
    const rotateSeconds = Number.isFinite(rotateNum)
      ? rotateNum <= 0
        ? 0
        : Math.max(5, Math.min(120, Math.round(rotateNum)))
      : DEFAULT_ANNOUNCEMENT_BAR.rotateSeconds;

    return {
      enabled:
        typeof obj.enabled === "boolean"
          ? obj.enabled
          : DEFAULT_ANNOUNCEMENT_BAR.enabled,
      mode: VALID_MODES.includes(obj.mode as AnnouncementBarMode)
        ? (obj.mode as AnnouncementBarMode)
        : DEFAULT_ANNOUNCEMENT_BAR.mode,
      tone: VALID_TONES.includes(obj.tone as AnnouncementBarTone)
        ? (obj.tone as AnnouncementBarTone)
        : DEFAULT_ANNOUNCEMENT_BAR.tone,
      message:
        typeof obj.message === "string" ? obj.message.trim().slice(0, 300) : "",
      linkUrl:
        typeof obj.linkUrl === "string" && obj.linkUrl.trim()
          ? obj.linkUrl.trim()
          : null,
      linkLabel:
        typeof obj.linkLabel === "string" && obj.linkLabel.trim()
          ? obj.linkLabel.trim().slice(0, 60)
          : DEFAULT_ANNOUNCEMENT_BAR.linkLabel,
      targetDegree: VALID_DEGREES.includes(obj.targetDegree as TargetDegree)
        ? (obj.targetDegree as TargetDegree)
        : "ALL",
      dismissible:
        typeof obj.dismissible === "boolean" ? obj.dismissible : true,
      quotes: quotesRaw.length > 0 ? quotesRaw : [...DEFAULT_RESEARCH_QUOTES],
      rotateSeconds,
    };
  } catch {
    return {
      ...DEFAULT_ANNOUNCEMENT_BAR,
      quotes: [...DEFAULT_RESEARCH_QUOTES],
    };
  }
}

export function sanitizeAnnouncementBarConfig(
  input: unknown,
  fallback: AnnouncementBarConfig = DEFAULT_ANNOUNCEMENT_BAR
): { config: AnnouncementBarConfig; error?: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { config: fallback };
  }

  const obj = input as Record<string, unknown>;
  const enabled =
    typeof obj.enabled === "boolean" ? obj.enabled : fallback.enabled;
  const mode: AnnouncementBarMode = VALID_MODES.includes(
    obj.mode as AnnouncementBarMode
  )
    ? (obj.mode as AnnouncementBarMode)
    : fallback.mode;
  const tone: AnnouncementBarTone = VALID_TONES.includes(
    obj.tone as AnnouncementBarTone
  )
    ? (obj.tone as AnnouncementBarTone)
    : fallback.tone;
  const message =
    typeof obj.message === "string"
      ? obj.message.trim().slice(0, 300)
      : fallback.message;
  const linkLabel =
    typeof obj.linkLabel === "string" && obj.linkLabel.trim()
      ? obj.linkLabel.trim().slice(0, 60)
      : "ดูรายละเอียด";
  const targetDegree: TargetDegree = VALID_DEGREES.includes(
    obj.targetDegree as TargetDegree
  )
    ? (obj.targetDegree as TargetDegree)
    : fallback.targetDegree;
  const dismissible =
    typeof obj.dismissible === "boolean"
      ? obj.dismissible
      : fallback.dismissible;

  const { url: linkUrl, error: linkError } = normalizeSafeHttpUrl(obj.linkUrl);
  if (linkError) {
    return {
      config: fallback,
      error: `ลิงก์ใน Announcement Bar ไม่ถูกต้อง: ${linkError}`,
    };
  }

  let quotes = fallback.quotes;
  if (Array.isArray(obj.quotes)) {
    quotes = obj.quotes
      .map((q) => String(q ?? "").trim().slice(0, 280))
      .filter(Boolean)
      .slice(0, MAX_ANNOUNCEMENT_QUOTES);
  }

  if (enabled && mode === "URGENT" && !message) {
    return {
      config: fallback,
      error: "กรุณากรอกข้อความประกาศด่วนเมื่อเปิดใช้งาน Announcement Bar โหมดประกาศด่วน",
    };
  }

  if (enabled && mode === "QUOTES" && quotes.length === 0) {
    return {
      config: fallback,
      error: "กรุณามีข้อความให้กำลังใจอย่างน้อย 1 ชุดเมื่อเปิดโหมดคำให้กำลังใจงานวิจัย",
    };
  }

  const rawRotate = Number(obj.rotateSeconds);
  const rotateSeconds = Number.isFinite(rawRotate)
    ? rawRotate <= 0
      ? 0
      : Math.max(5, Math.min(120, Math.round(rawRotate)))
    : fallback.rotateSeconds;

  return {
    config: {
      enabled,
      mode,
      tone,
      message,
      linkUrl,
      linkLabel,
      targetDegree,
      dismissible,
      quotes: quotes.length > 0 ? quotes : [...DEFAULT_RESEARCH_QUOTES],
      rotateSeconds,
    },
  };
}

export const ANNOUNCEMENT_BAR_DISMISS_PREFIX = "thesistrack_ann_bar_dismissed_";

/**
 * Deterministic short key used for sessionStorage dismissal so that updating
 * an urgent announcement or logging in again automatically brings the bar back.
 */
export function getAnnouncementBarDismissKey(
  config: AnnouncementBarConfig
): string {
  const signature =
    config.mode === "URGENT"
      ? `URGENT|${config.tone}|${config.targetDegree}|${config.message}|${
          config.linkUrl || ""
        }`
      : `QUOTES|${config.tone}|${config.targetDegree}|${config.quotes.length}`;

  let hash = 5381;
  for (let i = 0; i < signature.length; i++) {
    hash = ((hash << 5) + hash + signature.charCodeAt(i)) | 0;
  }
  return `${ANNOUNCEMENT_BAR_DISMISS_PREFIX}${(hash >>> 0).toString(36)}`;
}

/**
 * Clears all Announcement Bar dismissal flags so the bar immediately shows
 * again on fresh login or logout.
 */
export function clearAnnouncementBarDismissals(): void {
  if (typeof window === "undefined") return;
  for (const store of [window.sessionStorage, window.localStorage]) {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && k.startsWith(ANNOUNCEMENT_BAR_DISMISS_PREFIX)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        store.removeItem(k);
      }
    } catch {
      // ignore storage errors
    }
  }
}
