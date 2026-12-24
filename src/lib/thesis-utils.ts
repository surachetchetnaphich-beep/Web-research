export type ChapterKey =
  | "chapter1"
  | "chapter2"
  | "chapter3"
  | "chapter4"
  | "chapter5";

export type ChapterNotes = Record<ChapterKey, string>;

export const CHAPTER_KEYS: ChapterKey[] = [
  "chapter1",
  "chapter2",
  "chapter3",
  "chapter4",
  "chapter5",
];

export const EMPTY_CHAPTER_NOTES: ChapterNotes = {
  chapter1: "",
  chapter2: "",
  chapter3: "",
  chapter4: "",
  chapter5: "",
};

export function parseChapterNotes(raw?: string | null): ChapterNotes {
  const result: ChapterNotes = { ...EMPTY_CHAPTER_NOTES };
  if (!raw || typeof raw !== "string") return result;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const key of CHAPTER_KEYS) {
        const val = (parsed as Record<string, unknown>)[key];
        if (typeof val === "string") {
          result[key] = val;
        }
      }
    }
  } catch {
    // ignore malformed JSON
  }
  return result;
}

export function mergeChapterNotes(
  existingRaw: string | null | undefined,
  patch: unknown
): ChapterNotes {
  const merged = parseChapterNotes(existingRaw);
  if (patch && typeof patch === "object" && !Array.isArray(patch)) {
    for (const key of CHAPTER_KEYS) {
      const val = (patch as Record<string, unknown>)[key];
      if (typeof val === "string") {
        merged[key] = val;
      }
    }
  }
  return merged;
}

export type ChapterLinkVisibility = "PRIVATE" | "ADVISORS" | "PEERS";

export const MAX_LINKS_PER_CHAPTER = 20;

export interface ChapterLinkEntry {
  id: string;
  url: string;
  label: string;
  visibility: ChapterLinkVisibility;
  addedAt?: string;
}

export interface ChapterLinkItem {
  items: ChapterLinkEntry[];
  hiddenCount?: number;
  url: string | null;
  label: string;
  visibility: ChapterLinkVisibility;
  hiddenByPrivacy?: boolean;
}

export type ChapterLinks = Record<ChapterKey, ChapterLinkItem>;

function summarizeChapterLinkItems(
  items: ChapterLinkEntry[],
  hiddenCount = 0
): ChapterLinkItem {
  const latest = items.length > 0 ? items[items.length - 1] : null;
  return {
    items,
    hiddenCount,
    url: latest ? latest.url : null,
    label: latest ? latest.label : "",
    visibility: latest ? latest.visibility : "PRIVATE",
    hiddenByPrivacy: items.length === 0 && hiddenCount > 0,
  };
}

export function createEmptyChapterLink(): ChapterLinkItem {
  return summarizeChapterLinkItems([], 0);
}

export function createEmptyChapterLinks(): ChapterLinks {
  return {
    chapter1: createEmptyChapterLink(),
    chapter2: createEmptyChapterLink(),
    chapter3: createEmptyChapterLink(),
    chapter4: createEmptyChapterLink(),
    chapter5: createEmptyChapterLink(),
  };
}

function normalizeVisibility(raw: unknown): ChapterLinkVisibility {
  if (raw === "ADVISORS" || raw === "PEERS" || raw === "PRIVATE") {
    return raw;
  }
  return "PRIVATE";
}

function normalizeIsoTimestamp(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const dt = new Date(raw.trim());
  if (Number.isNaN(dt.getTime())) return undefined;
  return dt.toISOString();
}

function parseSingleLinkList(
  rawEntry: unknown,
  chapterKey: ChapterKey
): ChapterLinkEntry[] {
  if (!rawEntry) return [];

  // Format A: array of entries directly
  if (Array.isArray(rawEntry)) {
    return rawEntry
      .map((item, idx) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return null;
        const obj = item as Record<string, unknown>;
        const urlVal = typeof obj.url === "string" ? obj.url.trim() : "";
        if (!urlVal) return null;
        const idVal =
          typeof obj.id === "string" && obj.id.trim()
            ? obj.id.trim().slice(0, 64)
            : `${chapterKey}-rev-${idx + 1}`;
        const labelVal =
          typeof obj.label === "string" ? obj.label.trim().slice(0, 120) : "";
        const addedAt = normalizeIsoTimestamp(obj.addedAt);
        return {
          id: idVal,
          url: urlVal,
          label: labelVal,
          visibility: normalizeVisibility(obj.visibility),
          ...(addedAt ? { addedAt } : {}),
        };
      })
      .filter((x): x is ChapterLinkEntry => x !== null)
      .slice(0, MAX_LINKS_PER_CHAPTER);
  }

  if (typeof rawEntry !== "object") return [];
  const obj = rawEntry as Record<string, unknown>;

  // Format B: { items: [...] } (v2 multi-link object)
  if (Array.isArray(obj.items)) {
    return parseSingleLinkList(obj.items, chapterKey);
  }

  // Format C: legacy single-link object { url, label, visibility }
  const urlVal = typeof obj.url === "string" ? obj.url.trim() : "";
  if (!urlVal) return [];
  const labelVal =
    typeof obj.label === "string" ? obj.label.trim().slice(0, 120) : "";
  const addedAt = normalizeIsoTimestamp(obj.addedAt);
  return [
    {
      id: `legacy-${chapterKey}-1`,
      url: urlVal,
      label: labelVal,
      visibility: normalizeVisibility(obj.visibility),
      ...(addedAt ? { addedAt } : {}),
    },
  ];
}

export function parseChapterLinks(raw?: string | null): ChapterLinks {
  const result = createEmptyChapterLinks();
  if (!raw || typeof raw !== "string") return result;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const key of CHAPTER_KEYS) {
        const entry = (parsed as Record<string, unknown>)[key];
        const items = parseSingleLinkList(entry, key);
        result[key] = summarizeChapterLinkItems(items, 0);
      }
    }
  } catch {
    // ignore malformed JSON
  }
  return result;
}

export function mergeChapterLinks(
  existingRaw: string | null | undefined,
  patch: unknown
): { links: ChapterLinks; error?: string } {
  const merged = parseChapterLinks(existingRaw);
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    return { links: merged };
  }

  const nowIso = new Date().toISOString();

  for (const key of CHAPTER_KEYS) {
    const rawEntry = (patch as Record<string, unknown>)[key];
    if (rawEntry === undefined || rawEntry === null) {
      continue;
    }

    const existingItems = merged[key]?.items || [];

    // Multi-link payload: either { items: [...] } or [...] directly
    const rawItemsArray = Array.isArray(rawEntry)
      ? rawEntry
      : typeof rawEntry === "object" &&
        Array.isArray((rawEntry as Record<string, unknown>).items)
      ? ((rawEntry as Record<string, unknown>).items as unknown[])
      : null;

    if (rawItemsArray !== null) {
      if (rawItemsArray.length > MAX_LINKS_PER_CHAPTER) {
        return {
          links: merged,
          error: `สามารถแนบลิงก์ได้สูงสุด ${MAX_LINKS_PER_CHAPTER} รายการต่อบท`,
        };
      }

      const nextItems: ChapterLinkEntry[] = [];
      for (let i = 0; i < rawItemsArray.length; i++) {
        const rawItem = rawItemsArray[i];
        if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
          continue;
        }
        const obj = rawItem as Record<string, unknown>;
        const rawUrlStr = typeof obj.url === "string" ? obj.url.trim() : "";
        if (!rawUrlStr) {
          // Skip completely empty rows cleanly
          continue;
        }
        const normalized = normalizeSafeHttpUrl(rawUrlStr);
        if (normalized.error || !normalized.url) {
          return {
            links: merged,
            error: `ลิงก์ลำดับที่ ${i + 1}: ${
              normalized.error || "รูปแบบ URL ไม่ถูกต้อง"
            }`,
          };
        }

        const rawId =
          typeof obj.id === "string" && obj.id.trim()
            ? obj.id.trim().slice(0, 64)
            : `${key}-${Date.now()}-${i + 1}`;
        const existingMatch =
          existingItems.find((e) => e.id === rawId) ||
          existingItems.find((e) => e.url === normalized.url);
        const addedAt =
          normalizeIsoTimestamp(obj.addedAt) ||
          existingMatch?.addedAt ||
          nowIso;

        nextItems.push({
          id: rawId,
          url: normalized.url,
          label: String(obj.label || "").trim().slice(0, 120),
          visibility: normalizeVisibility(obj.visibility),
          addedAt,
        });
      }

      merged[key] = summarizeChapterLinkItems(nextItems, 0);
      continue;
    }

    // Backward-compatible legacy single-link patch: { url, label, visibility }
    if (typeof rawEntry === "object" && !Array.isArray(rawEntry)) {
      const obj = rawEntry as Record<string, unknown>;
      const current = merged[key] || createEmptyChapterLink();

      let nextUrl = current.url;
      if ("url" in obj) {
        const normalized = normalizeSafeHttpUrl(obj.url);
        if (normalized.error) {
          return { links: merged, error: normalized.error };
        }
        nextUrl = normalized.url;
      }

      const nextLabel =
        "label" in obj
          ? String(obj.label || "").trim().slice(0, 120)
          : current.label;
      const nextVisibility =
        "visibility" in obj
          ? normalizeVisibility(obj.visibility)
          : current.visibility;

      if (!nextUrl) {
        merged[key] = createEmptyChapterLink();
      } else {
        const prevFirst = existingItems[0];
        merged[key] = summarizeChapterLinkItems(
          [
            {
              id: prevFirst?.id || `legacy-${key}-1`,
              url: nextUrl,
              label: nextLabel,
              visibility: nextVisibility,
              addedAt: prevFirst?.addedAt || nowIso,
            },
          ],
          0
        );
      }
    }
  }

  return { links: merged };
}

export function applyChapterLinksPrivacy(
  rawOrParsed: string | ChapterLinks | null | undefined,
  thesisStudentId: string,
  viewer: { id: string; role: string },
  allowPeerLinkSharing: boolean
): ChapterLinks {
  const parsed: ChapterLinks =
    typeof rawOrParsed === "string" || !rawOrParsed
      ? parseChapterLinks(rawOrParsed)
      : rawOrParsed;

  const isOwner = viewer.id === thesisStudentId;
  if (isOwner) {
    const owned = createEmptyChapterLinks();
    for (const key of CHAPTER_KEYS) {
      const item = parsed[key] || createEmptyChapterLink();
      const items = Array.isArray(item.items)
        ? item.items
        : item.url
        ? [
            {
              id: `legacy-${key}-1`,
              url: item.url,
              label: item.label || "",
              visibility: item.visibility || "PRIVATE",
            },
          ]
        : [];
      owned[key] = summarizeChapterLinkItems(items, 0);
    }
    return owned;
  }

  const isFacultyOrAdmin = viewer.role !== "STUDENT";
  const result = createEmptyChapterLinks();

  for (const key of CHAPTER_KEYS) {
    const item = parsed[key] || createEmptyChapterLink();
    const allItems: ChapterLinkEntry[] = Array.isArray(item.items)
      ? item.items
      : item.url
      ? [
          {
            id: `legacy-${key}-1`,
            url: item.url,
            label: item.label || "",
            visibility: item.visibility || "PRIVATE",
          },
        ]
      : [];

    if (allItems.length === 0) {
      result[key] = createEmptyChapterLink();
      continue;
    }

    const visibleItems = allItems.filter((entry) => {
      if (isFacultyOrAdmin) {
        return entry.visibility === "ADVISORS" || entry.visibility === "PEERS";
      }
      return entry.visibility === "PEERS" && allowPeerLinkSharing;
    });

    const hiddenCount = allItems.length - visibleItems.length;
    result[key] = summarizeChapterLinkItems(visibleItems, hiddenCount);
  }

  return result;
}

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

export interface MilestoneDef {
  key: string;
  short: string;
  full: string;
}

export const DEFAULT_MILESTONE_ITEMS: MilestoneDef[] = [
  { key: "milestoneProposal", short: "สอบโครงร่าง", full: "ผ่านสอบโครงร่าง (Proposal)" },
  { key: "milestoneIrb", short: "จริยธรรมฯ (IRB)", full: "ผ่านจริยธรรมการวิจัย (IRB / EC)" },
  { key: "milestoneEnglish", short: "ภาษาอังกฤษ", full: "ผ่านเกณฑ์ภาษาอังกฤษ" },
  { key: "milestonePublication", short: "ตีพิมพ์บทความ", full: "ส่ง/ผ่านตีพิมพ์บทความวิชาการ" },
  { key: "milestoneDefense", short: "สอบป้องกัน", full: "ผ่านสอบป้องกันวิทยานิพนธ์" },
  { key: "milestoneFinalBook", short: "ส่งเล่มสมบูรณ์", full: "ส่งเล่มวิทยานิพนธ์ฉบับสมบูรณ์" },
];

export const DEFAULT_DOCTORAL_MILESTONE_ITEMS: MilestoneDef[] = [
  { key: "phdQe", short: "สอบ QE", full: "ผ่านสอบวัดคุณสมบัติ (Qualifying Exam)" },
  { key: "milestoneProposal", short: "สอบโครงร่าง", full: "ผ่านสอบโครงร่างดุษฎีนิพนธ์ (Proposal)" },
  { key: "milestoneIrb", short: "จริยธรรมฯ (IRB)", full: "ผ่านจริยธรรมการวิจัย (IRB / EC)" },
  { key: "milestoneEnglish", short: "ภาษาอังกฤษ", full: "ผ่านเกณฑ์ภาษาอังกฤษ ป.เอก" },
  { key: "milestonePublication", short: "ตีพิมพ์นานาชาติ", full: "ตีพิมพ์วารสารระดับนานาชาติ (Scopus/ISI)" },
  { key: "milestoneDefense", short: "สอบป้องกัน", full: "ผ่านสอบป้องกันดุษฎีนิพนธ์ (Final Defense)" },
  { key: "milestoneFinalBook", short: "ส่งเล่มสมบูรณ์", full: "ส่งเล่มดุษฎีนิพนธ์ฉบับสมบูรณ์" },
];

export function getDegreeMeta(degree?: string | null): {
  short: string;
  full: string;
  badgeClass: string;
} {
  if (degree === "DOCTORAL") {
    return {
      short: "ป.เอก",
      full: "ปริญญาเอก (Ph.D.)",
      badgeClass: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200",
    };
  }
  return {
    short: "ป.โท",
    full: "ปริญญาโท (Master's)",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  };
}

export function getTargetDegreeMeta(target?: string | null): {
  label: string;
  badgeClass: string;
} {
  if (target === "DOCTORAL") {
    return {
      label: "เฉพาะ ป.เอก",
      badgeClass: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200",
    };
  }
  if (target === "MASTER") {
    return {
      label: "เฉพาะ ป.โท",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    };
  }
  return {
    label: "ทุกหลักสูตร (ป.โท & ป.เอก)",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

export function getMilestonesForDegree(
  degree: string | null | undefined,
  masterDefs: MilestoneDef[],
  doctoralDefs: MilestoneDef[]
): MilestoneDef[] {
  return degree === "DOCTORAL" ? doctoralDefs : masterDefs;
}

export const MILESTONE_ITEMS = DEFAULT_MILESTONE_ITEMS;

export function parseMilestoneConfig(
  raw?: string | null,
  fallback: MilestoneDef[] = DEFAULT_MILESTONE_ITEMS
): MilestoneDef[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return fallback;
    }
    const valid = parsed
      .filter(
        (item) =>
          item &&
          typeof item.key === "string" &&
          item.key.trim().length > 0 &&
          typeof item.full === "string" &&
          item.full.trim().length > 0
      )
      .map((item) => ({
        key: String(item.key).trim(),
        full: String(item.full).trim(),
        short:
          typeof item.short === "string" && item.short.trim()
            ? String(item.short).trim()
            : String(item.full).trim().slice(0, 18),
      }));
    return valid.length > 0 ? valid : fallback;
  } catch {
    return fallback;
  }
}

export function extractMilestoneState(thesis: {
  milestoneProposal?: boolean;
  milestoneIrb?: boolean;
  milestoneEnglish?: boolean;
  milestonePublication?: boolean;
  milestoneDefense?: boolean;
  milestoneFinalBook?: boolean;
  milestoneState?: string | Record<string, boolean> | null;
}): Record<string, boolean> {
  const base: Record<string, boolean> = {
    milestoneProposal: Boolean(thesis.milestoneProposal),
    milestoneIrb: Boolean(thesis.milestoneIrb),
    milestoneEnglish: Boolean(thesis.milestoneEnglish),
    milestonePublication: Boolean(thesis.milestonePublication),
    milestoneDefense: Boolean(thesis.milestoneDefense),
    milestoneFinalBook: Boolean(thesis.milestoneFinalBook),
  };

  if (!thesis.milestoneState) return base;

  if (typeof thesis.milestoneState === "string") {
    try {
      const parsed = JSON.parse(thesis.milestoneState);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed)) {
          base[k] = Boolean(v);
        }
      }
    } catch {
      // ignore invalid JSON
    }
  } else if (typeof thesis.milestoneState === "object") {
    for (const [k, v] of Object.entries(thesis.milestoneState)) {
      base[k] = Boolean(v);
    }
  }

  return base;
}

export function countCompletedMilestones(
  m: {
    milestoneProposal?: boolean;
    milestoneIrb?: boolean;
    milestoneEnglish?: boolean;
    milestonePublication?: boolean;
    milestoneDefense?: boolean;
    milestoneFinalBook?: boolean;
    milestoneState?: string | Record<string, boolean> | null;
  },
  definitions: MilestoneDef[] = DEFAULT_MILESTONE_ITEMS
): number {
  const state = extractMilestoneState(m);
  return definitions.reduce((acc, item) => acc + (state[item.key] ? 1 : 0), 0);
}

export function normalizeSafeHttpUrl(raw: unknown): {
  url: string | null;
  error?: string;
} {
  if (raw === undefined || raw === null) return { url: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { url: null };

  const candidate =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { url: null, error: "URL ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น" };
    }
    return { url: parsed.toString() };
  } catch {
    return { url: null, error: "รูปแบบ URL ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง" };
  }
}

export function buildGoogleCalendarUrl(params: {
  studentName?: string;
  titleTh?: string;
  nextMeetingAt: string | Date;
  nextMeetingType?: string | null;
  nextMeetingLocation?: string | null;
  nextAction?: string | null;
}): string {
  const start =
    typeof params.nextMeetingAt === "string"
      ? new Date(params.nextMeetingAt)
      : params.nextMeetingAt;
  if (Number.isNaN(start.getTime())) return "#";

  const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour default
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const modeLabel = params.nextMeetingType === "ONLINE" ? "Online" : "In-Class";
  const text = params.studentName
    ? `[ThesisTrack] นัดพบวิทยานิพนธ์ (${modeLabel}) - ${params.studentName}`
    : `[ThesisTrack] นัดพบวิทยานิพนธ์ (${modeLabel})`;

  const detailLines = [
    params.titleTh ? `หัวข้อวิจัย: ${params.titleTh}` : "",
    `รูปแบบ: ${modeLabel}`,
    params.nextMeetingLocation ? `สถานที่/ลิงก์: ${params.nextMeetingLocation}` : "",
    params.nextAction ? `สิ่งที่ต้องเตรียม: ${params.nextAction}` : "",
  ].filter(Boolean);

  const query = new URLSearchParams({
    action: "TEMPLATE",
    text,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: detailLines.join("\n"),
    location: params.nextMeetingLocation || modeLabel,
  });

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export function buildMeetingIcsContent(params: {
  studentName?: string;
  titleTh?: string;
  nextMeetingAt: string | Date;
  nextMeetingType?: string | null;
  nextMeetingLocation?: string | null;
  nextAction?: string | null;
}): string | null {
  const start =
    typeof params.nextMeetingAt === "string"
      ? new Date(params.nextMeetingAt)
      : params.nextMeetingAt;
  if (Number.isNaN(start.getTime())) return null;

  const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour default
  const fmtUtc = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const modeLabel = params.nextMeetingType === "ONLINE" ? "Online" : "In-Class";
  const summary = params.studentName
    ? `[ThesisTrack] นัดพบวิทยานิพนธ์ (${modeLabel}) - ${params.studentName}`
    : `[ThesisTrack] นัดพบวิทยานิพนธ์ (${modeLabel})`;

  const detailLines = [
    params.titleTh ? `หัวข้อวิจัย: ${params.titleTh}` : "",
    `รูปแบบ: ${modeLabel}`,
    params.nextMeetingLocation
      ? `สถานที่/ลิงก์: ${params.nextMeetingLocation}`
      : "",
    params.nextAction ? `สิ่งที่ต้องเตรียม: ${params.nextAction}` : "",
  ].filter(Boolean);

  const uid = `thesistrack-${start.getTime()}-${Math.random()
    .toString(36)
    .slice(2, 8)}@thesistrack`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ThesisTrack//Graduate Thesis Meeting//TH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${fmtUtc(new Date())}`,
    `DTSTART:${fmtUtc(start)}`,
    `DTEND:${fmtUtc(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(detailLines.join("\n"))}`,
    `LOCATION:${escapeIcsText(params.nextMeetingLocation || modeLabel)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`เตือนนัดพบอาจารย์ในอีก 30 นาที: ${summary}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}

export function downloadMeetingIcs(params: {
  studentName?: string;
  titleTh?: string;
  nextMeetingAt: string | Date;
  nextMeetingType?: string | null;
  nextMeetingLocation?: string | null;
  nextAction?: string | null;
}): void {
  const ics = buildMeetingIcsContent(params);
  if (!ics || typeof window === "undefined") return;

  const start =
    typeof params.nextMeetingAt === "string"
      ? new Date(params.nextMeetingAt)
      : params.nextMeetingAt;
  const datePart = Number.isNaN(start.getTime())
    ? "meeting"
    : start.toISOString().slice(0, 10);

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `thesistrack-meeting-${datePart}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getDaysSince(dateInput: string | Date): number {
  const dt = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(dt.getTime())) return 0;
  const diffMs = Date.now() - dt.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export const ONLINE_WINDOW_MS = 7 * 60 * 1000; // 7 minutes (matches 2.5-min presence heartbeat)

export function isUserOnline(lastActiveAt?: string | Date | null): boolean {
  if (!lastActiveAt) return false;
  const dt =
    typeof lastActiveAt === "string" ? new Date(lastActiveAt) : lastActiveAt;
  if (Number.isNaN(dt.getTime())) return false;
  return Date.now() - dt.getTime() <= ONLINE_WINDOW_MS;
}

export function getLatestActivityTime(
  lastActiveAt?: string | Date | null,
  lastLoginAt?: string | Date | null
): string | null {
  const activeMs = lastActiveAt ? new Date(lastActiveAt).getTime() : NaN;
  const loginMs = lastLoginAt ? new Date(lastLoginAt).getTime() : NaN;
  const validActive = !Number.isNaN(activeMs);
  const validLogin = !Number.isNaN(loginMs);

  if (validActive && validLogin) {
    return new Date(Math.max(activeMs, loginMs)).toISOString();
  }
  if (validActive) return new Date(activeMs).toISOString();
  if (validLogin) return new Date(loginMs).toISOString();
  return null;
}

export function formatRelativeThaiTime(dateInput?: string | Date | null): string {
  if (!dateInput) return "ยังไม่เคยเข้าสู่ระบบ";
  const dt = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(dt.getTime())) return "-";

  const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
  if (diffSec < 60) return "เมื่อสักครู่";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} ชั่วโมงที่แล้ว`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;
  return formatThaiDateTime(dt);
}

export function isInactiveStudent(
  lastUpdate: string | Date,
  status: string,
  thresholdDays = 14
): boolean {
  if (status === "COMPLETED") return false;
  return getDaysSince(lastUpdate) >= thresholdDays;
}

export function applyPeerLinkPrivacy<
  T extends {
    studentId: string;
    manuscriptUrl?: string | null;
    slidesUrl?: string | null;
    repositoryUrl?: string | null;
    shareLinksWithPeers: boolean;
  },
>(
  thesis: T,
  viewer: { id: string; role: string },
  allowPeerLinkSharing: boolean
): T & { linksHiddenByPrivacy: boolean } {
  const isPeerStudent =
    viewer.role === "STUDENT" && thesis.studentId !== viewer.id;

  if (!isPeerStudent) {
    return { ...thesis, linksHiddenByPrivacy: false };
  }

  const canSeeLinks = allowPeerLinkSharing && thesis.shareLinksWithPeers;
  if (canSeeLinks) {
    return { ...thesis, linksHiddenByPrivacy: false };
  }

  return {
    ...thesis,
    manuscriptUrl: null,
    slidesUrl: null,
    repositoryUrl: null,
    linksHiddenByPrivacy: true,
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

export interface MinimalFaculty {
  id: string;
  name: string;
  email: string;
  department?: string | null;
  role?: "ADMIN" | "ADVISOR" | "CO_ADVISOR" | "STUDENT";
}

export interface RawThesisAdvisorLink {
  role: string;
  user: MinimalFaculty;
}

export function extractThesisAdvisors(thesis: {
  advisor?: MinimalFaculty | null;
  coAdvisor?: MinimalFaculty | null;
  thesisAdvisors?: RawThesisAdvisorLink[] | null;
}): {
  advisors: MinimalFaculty[];
  coAdvisors: MinimalFaculty[];
  advisor: MinimalFaculty | null;
  coAdvisor: MinimalFaculty | null;
} {
  const mainList: MinimalFaculty[] = [];
  const coList: MinimalFaculty[] = [];
  const mainIds = new Set<string>();
  const coIds = new Set<string>();

  if (Array.isArray(thesis.thesisAdvisors) && thesis.thesisAdvisors.length > 0) {
    for (const link of thesis.thesisAdvisors) {
      if (!link?.user?.id) continue;
      if (link.role === "MAIN") {
        if (!mainIds.has(link.user.id)) {
          mainIds.add(link.user.id);
          mainList.push(link.user);
        }
      } else if (link.role === "CO") {
        if (!coIds.has(link.user.id)) {
          coIds.add(link.user.id);
          coList.push(link.user);
        }
      }
    }
  } else {
    if (thesis.advisor?.id) {
      mainIds.add(thesis.advisor.id);
      mainList.push(thesis.advisor);
    }
    if (thesis.coAdvisor?.id && !mainIds.has(thesis.coAdvisor.id)) {
      coIds.add(thesis.coAdvisor.id);
      coList.push(thesis.coAdvisor);
    }
  }

  // Ensure no faculty member appears in both main and co simultaneously (MAIN takes priority)
  const cleanCoList = coList.filter((u) => !mainIds.has(u.id));

  return {
    advisors: mainList,
    coAdvisors: cleanCoList,
    advisor: mainList[0] ?? null,
    coAdvisor: cleanCoList[0] ?? null,
  };
}

export function getMainAdvisors<T extends MinimalFaculty>(thesis: {
  advisors?: T[];
  advisor?: T | null;
}): T[] {
  if (Array.isArray(thesis.advisors)) return thesis.advisors;
  return thesis.advisor ? [thesis.advisor] : [];
}

export function getCoAdvisors<T extends MinimalFaculty>(thesis: {
  coAdvisors?: T[];
  coAdvisor?: T | null;
}): T[] {
  if (Array.isArray(thesis.coAdvisors)) return thesis.coAdvisors;
  return thesis.coAdvisor ? [thesis.coAdvisor] : [];
}

export function formatAdvisorNames(
  list: Array<{ name: string }>,
  fallback = "-"
): string {
  if (!list || list.length === 0) return fallback;
  return list.map((a) => a.name).join(", ");
}

export function isThesisSupervisedBy(
  thesis: {
    advisorId?: string | null;
    coAdvisorId?: string | null;
    advisor?: { id: string } | null;
    coAdvisor?: { id: string } | null;
    advisors?: Array<{ id: string }>;
    coAdvisors?: Array<{ id: string }>;
    thesisAdvisors?: Array<{ userId?: string; user?: { id: string } }>;
  },
  userId: string,
  roleFilter?: "MAIN" | "CO"
): boolean {
  if (!userId) return false;
  if (roleFilter === "MAIN") {
    if (thesis.advisors && thesis.advisors.length > 0) {
      return thesis.advisors.some((a) => a.id === userId);
    }
    return thesis.advisorId === userId || thesis.advisor?.id === userId;
  }
  if (roleFilter === "CO") {
    if (thesis.coAdvisors && thesis.coAdvisors.length > 0) {
      return thesis.coAdvisors.some((a) => a.id === userId);
    }
    return thesis.coAdvisorId === userId || thesis.coAdvisor?.id === userId;
  }

  if (thesis.advisorId === userId || thesis.coAdvisorId === userId) return true;
  if (thesis.advisor?.id === userId || thesis.coAdvisor?.id === userId) return true;
  if (thesis.advisors?.some((a) => a.id === userId)) return true;
  if (thesis.coAdvisors?.some((a) => a.id === userId)) return true;
  if (
    thesis.thesisAdvisors?.some(
      (ta) => ta.userId === userId || ta.user?.id === userId
    )
  ) {
    return true;
  }
  return false;
}

export function normalizeAdvisorIdLists(params: {
  advisorIds?: unknown;
  coAdvisorIds?: unknown;
  advisorId?: unknown;
  coAdvisorId?: unknown;
}): {
  advisorIds: string[];
  coAdvisorIds: string[];
  primaryAdvisorId: string | null;
  primaryCoAdvisorId: string | null;
} {
  const parseList = (arr: unknown, single: unknown): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    if (Array.isArray(arr)) {
      for (const item of arr) {
        const id = typeof item === "string" ? item.trim() : "";
        if (id && !seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    } else if (typeof single === "string" && single.trim()) {
      const id = single.trim();
      seen.add(id);
      out.push(id);
    }
    return out;
  };

  const mainIds = parseList(params.advisorIds, params.advisorId);
  const mainSet = new Set(mainIds);
  const coIds = parseList(params.coAdvisorIds, params.coAdvisorId).filter(
    (id) => !mainSet.has(id)
  );

  return {
    advisorIds: mainIds,
    coAdvisorIds: coIds,
    primaryAdvisorId: mainIds[0] ?? null,
    primaryCoAdvisorId: coIds[0] ?? null,
  };
}
