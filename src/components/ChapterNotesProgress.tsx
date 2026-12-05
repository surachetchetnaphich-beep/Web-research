"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Lock,
  Pencil,
  Save,
  Users,
  X,
} from "lucide-react";
import {
  CHAPTER_LABELS,
  ChapterKey,
  ChapterLinkItem,
  ChapterLinks,
  ChapterLinkVisibility,
  ChapterNotes,
  ChapterProgress,
  createEmptyChapterLink,
  createEmptyChapterLinks,
  EMPTY_CHAPTER_NOTES,
  getProgressColor,
  getProgressTextColor,
  normalizeSafeHttpUrl,
} from "@/lib/thesis-utils";

interface ChapterNotesProgressProps {
  thesisId: string;
  progress: ChapterProgress;
  initialChapterNotes?: ChapterNotes;
  initialChapterLinks?: ChapterLinks;
  editable?: boolean;
  canEditLinks?: boolean;
  detailed?: boolean;
}

const CHAPTER_PLACEHOLDERS: Record<ChapterKey, string> = {
  chapter1:
    "เช่น บันทึกความคืบหน้าบทที่ 1: ความเป็นมาและปัญหา วัตถุประสงค์ ขอบเขตการวิจัย หรือส่วนที่แก้ไขตามข้อเสนอแนะอาจารย์...",
  chapter2:
    "เช่น บันทึกความคืบหน้าบทที่ 2: ทฤษฎี/งานวิจัยที่ทบทวนแล้ว รายการบทความที่เพิ่มใหม่ หรือกรอบแนวคิด...",
  chapter3:
    "เช่น บันทึกความคืบหน้าบทที่ 3: การออกแบบการทดลอง ชุดข้อมูล เครื่องมือวิจัย ขั้นตอนการเก็บข้อมูล...",
  chapter4:
    "เช่น บันทึกความคืบหน้าบทที่ 4: ผลการทดลอง/วิเคราะห์ข้อมูล ตารางและกราฟที่จัดทำแล้ว การอภิปรายผล...",
  chapter5:
    "เช่น บันทึกความคืบหน้าบทที่ 5: สรุปผลการวิจัย ข้อจำกัด และข้อเสนอแนะสำหรับงานวิจัยในอนาคต...",
};

const VISIBILITY_META: Record<
  ChapterLinkVisibility,
  {
    label: string;
    short: string;
    desc: string;
    badgeClass: string;
    activeBtnClass: string;
  }
> = {
  PRIVATE: {
    label: "ส่วนตัว (เฉพาะฉัน)",
    short: "ส่วนตัว",
    desc: "เห็นได้เฉพาะคุณคนเดียวเท่านั้น (อาจารย์และเพื่อนจะไม่เห็นลิงก์นี้)",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    activeBtnClass: "border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-200",
  },
  ADVISORS: {
    label: "ฉันและอาจารย์",
    short: "อาจารย์",
    desc: "เห็นได้เฉพาะคุณและอาจารย์ที่ปรึกษา/ผู้ดูแลหลักสูตร (เพื่อนร่วมรุ่นไม่เห็น)",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
    activeBtnClass: "border-indigo-400 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200",
  },
  PEERS: {
    label: "แชร์เพื่อนในกลุ่มด้วย",
    short: "กลุ่ม",
    desc: "อาจารย์และเพื่อนร่วมระดับหลักสูตรสามารถเปิดดูลิงก์เอกสารบทนี้ได้",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    activeBtnClass: "border-emerald-400 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200",
  },
};

function mergeInitialLinks(initial?: ChapterLinks): ChapterLinks {
  const base = createEmptyChapterLinks();
  if (!initial) return base;
  for (const ch of CHAPTER_LABELS) {
    if (initial[ch.key]) {
      base[ch.key] = { ...createEmptyChapterLink(), ...initial[ch.key] };
    }
  }
  return base;
}

export default function ChapterNotesProgress({
  thesisId,
  progress,
  initialChapterNotes,
  initialChapterLinks,
  editable = false,
  canEditLinks = false,
  detailed = false,
}: ChapterNotesProgressProps) {
  const router = useRouter();
  const [notes, setNotes] = useState<ChapterNotes>(() => ({
    ...EMPTY_CHAPTER_NOTES,
    ...(initialChapterNotes || {}),
  }));
  const [links, setLinks] = useState<ChapterLinks>(() =>
    mergeInitialLinks(initialChapterLinks)
  );
  const [activeChapter, setActiveChapter] = useState<ChapterKey | null>(null);
  const [draftText, setDraftText] = useState("");
  const [draftUrl, setDraftUrl] = useState("");
  const [draftLabel, setDraftLabel] = useState("");
  const [draftVisibility, setDraftVisibility] =
    useState<ChapterLinkVisibility>("PRIVATE");
  const [saving, setSaving] = useState(false);
  const [savedChapter, setSavedChapter] = useState<ChapterKey | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setNotes({
      ...EMPTY_CHAPTER_NOTES,
      ...(initialChapterNotes || {}),
    });
  }, [initialChapterNotes]);

  useEffect(() => {
    setLinks(mergeInitialLinks(initialChapterLinks));
  }, [initialChapterLinks]);

  function handleSelectChapter(key: ChapterKey) {
    setError("");
    setSavedChapter(null);
    if (activeChapter === key) {
      setActiveChapter(null);
      return;
    }
    setActiveChapter(key);
    setDraftText(notes[key] || "");
    const linkItem = links[key] || createEmptyChapterLink();
    setDraftUrl(linkItem.url || "");
    setDraftLabel(linkItem.label || "");
    setDraftVisibility(linkItem.visibility || "PRIVATE");
  }

  async function handleSaveChapter(e: FormEvent) {
    e.preventDefault();
    if (!activeChapter || !editable) return;

    setSaving(true);
    setError("");
    setSavedChapter(null);

    try {
      const payload: Record<string, unknown> = {
        chapterNotes: {
          [activeChapter]: draftText,
        },
      };
      if (canEditLinks) {
        payload.chapterLinks = {
          [activeChapter]: {
            url: draftUrl.trim(),
            label: draftLabel.trim(),
            visibility: draftVisibility,
          },
        };
      }

      const res = await fetch(`/api/theses/${thesisId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถบันทึกข้อมูลบทนี้ได้");
        return;
      }

      setNotes((prev) => ({
        ...prev,
        [activeChapter]: draftText,
      }));
      if (canEditLinks && data.thesis?.chapterLinks?.[activeChapter]) {
        const savedLink: ChapterLinkItem = data.thesis.chapterLinks[activeChapter];
        setLinks((prev) => ({
          ...prev,
          [activeChapter]: savedLink,
        }));
        setDraftUrl(savedLink.url || "");
        setDraftLabel(savedLink.label || "");
        setDraftVisibility(savedLink.visibility || "PRIVATE");
      }
      setSavedChapter(activeChapter);
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  function renderVisibilityIcon(vis: ChapterLinkVisibility, className = "h-3 w-3") {
    if (vis === "PRIVATE") return <Lock className={className} />;
    if (vis === "ADVISORS") return <Users className={className} />;
    return <Globe className={className} />;
  }

  function renderReadOnlyLinkBlock(chKey: ChapterKey) {
    const linkItem = links[chKey];
    if (!linkItem) return null;
    if (linkItem.url) {
      const meta = VISIBILITY_META[linkItem.visibility || "PRIVATE"];
      return (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="h-4 w-4 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                {linkItem.label || "เอกสารประกอบบทนี้"}
              </p>
              <p className="text-[11px] text-slate-500 truncate max-w-[280px] sm:max-w-md">
                {linkItem.url}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
            >
              {renderVisibilityIcon(linkItem.visibility, "h-2.5 w-2.5")}
              {meta.short}
            </span>
            <a
              href={linkItem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              เปิดลิงก์
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      );
    }

    if (linkItem.hiddenByPrivacy) {
      return (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2 flex items-center gap-2 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span>นักศึกษาแนบลิงก์เอกสารบทนี้ไว้เป็นแบบส่วนตัว</span>
        </div>
      );
    }
    return null;
  }

  function renderLinkEditorFields(chShort: string) {
    if (!canEditLinks) return null;
    const visMeta = VISIBILITY_META[draftVisibility];

    return (
      <div className="rounded-xl border border-slate-200/90 bg-white p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Link2 className="h-3.5 w-3.5 text-indigo-600" />
            ลิงก์เอกสารส่วนตัว ({chShort})
          </label>
          {(() => {
            const safePreview = normalizeSafeHttpUrl(draftUrl);
            return safePreview.url ? (
              <a
                href={safePreview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                ทดสอบเปิดลิงก์
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null;
          })()}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-7">
            <input
              type="text"
              value={draftUrl}
              onChange={(e) => {
                setDraftUrl(e.target.value);
                setSavedChapter(null);
              }}
              placeholder="วางลิงก์ Google Docs, Overleaf, OneDrive, GitHub..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <input
              type="text"
              maxLength={120}
              value={draftLabel}
              onChange={(e) => {
                setDraftLabel(e.target.value);
                setSavedChapter(null);
              }}
              placeholder="ชื่อเรียกสั้นๆ (ไม่บังคับ)"
              className="w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Privacy Selector */}
        <div className="space-y-1.5 pt-0.5">
          <p className="text-[11px] font-semibold text-slate-600">
            ตั้งค่าความเป็นส่วนตัวของลิงก์นี้:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {(["PRIVATE", "ADVISORS", "PEERS"] as ChapterLinkVisibility[]).map(
              (vis) => {
                const m = VISIBILITY_META[vis];
                const isActive = draftVisibility === vis;
                return (
                  <button
                    key={vis}
                    type="button"
                    onClick={() => {
                      setDraftVisibility(vis);
                      setSavedChapter(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                      isActive
                        ? m.activeBtnClass
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {renderVisibilityIcon(vis, "h-3 w-3 shrink-0")}
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              }
            )}
          </div>
          <p className="text-[11px] text-slate-500">{visMeta.desc}</p>
        </div>
      </div>
    );
  }

  const activeMeta = activeChapter
    ? CHAPTER_LABELS.find((c) => c.key === activeChapter) || null
    : null;

  // Detailed vertical list mode (used on /students/[id])
  if (detailed) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-slate-500">
          {canEditLinks
            ? "คลิกที่แต่ละบท (บทที่ 1–5) เพื่อบันทึกความคืบหน้า และวางลิงก์เอกสารส่วนตัวพร้อมเลือกสิทธิ์การมองเห็นได้ทุกบท"
            : editable
            ? "คลิกที่แต่ละบท (บทที่ 1–5) เพื่อบันทึกหรือแก้ไขรายละเอียดความคืบหน้า และเปิดดูลิงก์เอกสารที่นักศึกษาแชร์ไว้"
            : "คลิกที่แต่ละบทเพื่ออ่านบันทึกความคืบหน้าของนักศึกษาในบทนั้น"}
        </p>

        <div className="space-y-2.5">
          {CHAPTER_LABELS.map((ch) => {
            const val = progress[ch.key] ?? 0;
            const barColor = getProgressColor(val);
            const textColor = getProgressTextColor(val);
            const chapterText = (notes[ch.key] || "").trim();
            const hasNote = chapterText.length > 0;
            const linkItem = links[ch.key];
            const hasVisibleLink = Boolean(linkItem?.url);
            const hasHiddenLink = Boolean(linkItem?.hiddenByPrivacy);
            const isOpen = activeChapter === ch.key;

            return (
              <div
                key={ch.key}
                className={`rounded-xl border transition-all ${
                  isOpen
                    ? "border-indigo-400 bg-indigo-50/30 ring-2 ring-indigo-100"
                    : "border-slate-200/80 bg-white hover:border-indigo-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectChapter(ch.key)}
                  className="w-full text-left p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-sm font-semibold text-slate-800">
                        {ch.full}
                      </span>
                      {hasNote && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0 text-[10px] font-semibold text-indigo-700">
                          <FileText className="h-2.5 w-2.5" />
                          มีบันทึก
                        </span>
                      )}
                      {hasVisibleLink && linkItem && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0 text-[10px] font-semibold ${
                            VISIBILITY_META[linkItem.visibility].badgeClass
                          }`}
                        >
                          {renderVisibilityIcon(
                            linkItem.visibility,
                            "h-2.5 w-2.5"
                          )}
                          ลิงก์ ({VISIBILITY_META[linkItem.visibility].short})
                        </span>
                      )}
                      {!hasVisibleLink && hasHiddenLink && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0 text-[10px] font-medium text-slate-500">
                          <Lock className="h-2.5 w-2.5" />
                          ลิงก์ส่วนตัว
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs sm:text-sm font-bold tabular-nums ${textColor}`}
                      >
                        {val}%
                      </span>
                      {editable ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          <Pencil className="h-3 w-3" />
                          {hasNote || hasVisibleLink ? "แก้ไข" : "เพิ่มบันทึก"}
                        </span>
                      ) : hasNote || hasVisibleLink ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          ดูรายละเอียด
                        </span>
                      ) : null}
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-indigo-600" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${val}%` }}
                    />
                  </div>

                  {!isOpen && hasNote && (
                    <p className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-600 line-clamp-2 whitespace-pre-line">
                      {chapterText}
                    </p>
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-indigo-100 px-3.5 pb-3.5 pt-3 space-y-3">
                    {editable ? (
                      <form onSubmit={handleSaveChapter} className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-700">
                            บันทึกรายละเอียดความคืบหน้า ({ch.full})
                          </label>
                          <textarea
                            rows={4}
                            value={draftText}
                            onChange={(e) => {
                              setDraftText(e.target.value);
                              setSavedChapter(null);
                            }}
                            placeholder={CHAPTER_PLACEHOLDERS[ch.key]}
                            className="w-full rounded-xl border border-indigo-300 bg-white p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </div>

                        {canEditLinks
                          ? renderLinkEditorFields(ch.short)
                          : renderReadOnlyLinkBlock(ch.key)}

                        {error && (
                          <p className="text-xs font-medium text-rose-600">
                            {error}
                          </p>
                        )}
                        {savedChapter === ch.key && (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            บันทึกข้อมูล{ch.short}เรียบร้อยแล้ว
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveChapter(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            ปิด
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                          >
                            <Save className="h-3.5 w-3.5" />
                            {saving ? "กำลังบันทึก..." : `บันทึก${ch.short}`}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {hasNote
                            ? chapterText
                            : "นักศึกษายังไม่ได้เพิ่มบันทึกความคืบหน้าในบทนี้"}
                        </div>
                        {renderReadOnlyLinkBlock(ch.key)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Compact 5-column clickable grid mode (used in StudentSpotlightCard & MyThesisClient)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {CHAPTER_LABELS.map((ch) => {
          const val = progress[ch.key] ?? 0;
          const barColor = getProgressColor(val);
          const textColor = getProgressTextColor(val);
          const hasNote = (notes[ch.key] || "").trim().length > 0;
          const linkItem = links[ch.key];
          const hasLink = Boolean(linkItem?.url);
          const isSelected = activeChapter === ch.key;

          return (
            <button
              key={ch.key}
              type="button"
              onClick={() => handleSelectChapter(ch.key)}
              title={`${ch.full}: ${val}% — คลิกเพื่อ${
                editable ? "บันทึก/วางลิงก์เอกสาร" : "อ่าน"
              }`}
              className={`rounded-xl border p-2.5 text-left transition-all ${
                isSelected
                  ? "border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-200 shadow-sm"
                  : "border-slate-200/80 bg-slate-50/80 hover:border-indigo-300 hover:bg-indigo-50/40"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-semibold text-slate-700">{ch.short}</span>
                <span className={`font-bold tabular-nums ${textColor}`}>
                  {val}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${val}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                {hasNote ? (
                  <span className="inline-flex items-center gap-0.5 font-semibold text-indigo-700 truncate">
                    <FileText className="h-2.5 w-2.5 shrink-0" />
                    บันทึก
                  </span>
                ) : editable ? (
                  <span className="inline-flex items-center gap-0.5 text-slate-400 truncate">
                    <Pencil className="h-2.5 w-2.5 shrink-0" />
                    จด/ลิงก์
                  </span>
                ) : (
                  <span className="text-slate-400">ว่าง</span>
                )}
                {hasLink && linkItem && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded px-1 py-0 text-[9px] font-bold shrink-0 ${
                      linkItem.visibility === "PRIVATE"
                        ? "bg-amber-100 text-amber-800"
                        : linkItem.visibility === "ADVISORS"
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-emerald-100 text-emerald-700"
                    }`}
                    title={`ลิงก์เอกสาร (${VISIBILITY_META[linkItem.visibility].label})`}
                  >
                    {renderVisibilityIcon(linkItem.visibility, "h-2.5 w-2.5")}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {!activeChapter && editable && (
        <p className="text-[11px] text-indigo-600/90 flex items-center gap-1">
          <Pencil className="h-3 w-3 shrink-0" />
          คลิกที่ <strong>บทที่ 1–5</strong> ด้านบนเพื่อจดบันทึกและวาง
          <strong>ลิงก์เอกสารส่วนตัวประจำบท</strong> (ตั้งค่าส่วนตัวได้)
        </p>
      )}

      {activeChapter && activeMeta && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-indigo-950">
                {activeMeta.full}
              </span>
              <span
                className={`rounded-full bg-white border border-indigo-200 px-2 py-0 text-[11px] font-bold tabular-nums ${getProgressTextColor(
                  progress[activeChapter] ?? 0
                )}`}
              >
                {progress[activeChapter] ?? 0}%
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveChapter(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
              title="ปิด"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {editable ? (
            <form onSubmit={handleSaveChapter} className="space-y-3">
              <textarea
                rows={4}
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  setSavedChapter(null);
                }}
                placeholder={CHAPTER_PLACEHOLDERS[activeChapter]}
                className="w-full rounded-xl border border-indigo-300 bg-white p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />

              {canEditLinks
                ? renderLinkEditorFields(activeMeta.short)
                : renderReadOnlyLinkBlock(activeChapter)}

              {error && (
                <p className="text-xs font-medium text-rose-600">{error}</p>
              )}
              {savedChapter === activeChapter && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  บันทึกข้อมูลและลิงก์{activeMeta.short}เรียบร้อยแล้ว
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  สลับบทอื่นได้โดยคลิกปุ่ม บทที่ 1–5 ด้านบน
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveChapter(null)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    ปิด
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "กำลังบันทึก..." : `บันทึก${activeMeta.short}`}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {(notes[activeChapter] || "").trim() ||
                  "ยังไม่มีบันทึกความคืบหน้าสำหรับบทนี้"}
              </div>
              {renderReadOnlyLinkBlock(activeChapter)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
