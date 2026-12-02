"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Pencil,
  Save,
  X,
} from "lucide-react";
import {
  CHAPTER_LABELS,
  ChapterKey,
  ChapterNotes,
  ChapterProgress,
  EMPTY_CHAPTER_NOTES,
  getProgressColor,
  getProgressTextColor,
} from "@/lib/thesis-utils";

interface ChapterNotesProgressProps {
  thesisId: string;
  progress: ChapterProgress;
  initialChapterNotes?: ChapterNotes;
  editable?: boolean;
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

export default function ChapterNotesProgress({
  thesisId,
  progress,
  initialChapterNotes,
  editable = false,
  detailed = false,
}: ChapterNotesProgressProps) {
  const router = useRouter();
  const [notes, setNotes] = useState<ChapterNotes>(() => ({
    ...EMPTY_CHAPTER_NOTES,
    ...(initialChapterNotes || {}),
  }));
  const [activeChapter, setActiveChapter] = useState<ChapterKey | null>(null);
  const [draftText, setDraftText] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedChapter, setSavedChapter] = useState<ChapterKey | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setNotes({
      ...EMPTY_CHAPTER_NOTES,
      ...(initialChapterNotes || {}),
    });
  }, [initialChapterNotes]);

  function handleSelectChapter(key: ChapterKey) {
    setError("");
    setSavedChapter(null);
    if (activeChapter === key) {
      setActiveChapter(null);
      return;
    }
    setActiveChapter(key);
    setDraftText(notes[key] || "");
  }

  async function handleSaveChapter(e: FormEvent) {
    e.preventDefault();
    if (!activeChapter || !editable) return;

    setSaving(true);
    setError("");
    setSavedChapter(null);

    try {
      const res = await fetch(`/api/theses/${thesisId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapterNotes: {
            [activeChapter]: draftText,
          },
        }),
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
      setSavedChapter(activeChapter);
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  const activeMeta = activeChapter
    ? CHAPTER_LABELS.find((c) => c.key === activeChapter) || null
    : null;

  // Detailed vertical list mode (used on /students/[id])
  if (detailed) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-slate-500">
          {editable
            ? "คลิกที่แต่ละบท (บทที่ 1–5) เพื่อบันทึกหรือแก้ไขรายละเอียดความคืบหน้าเป็นข้อความได้ทุกบท"
            : "คลิกที่แต่ละบทเพื่ออ่านบันทึกความคืบหน้าของนักศึกษาในบทนั้น"}
        </p>

        <div className="space-y-2.5">
          {CHAPTER_LABELS.map((ch) => {
            const val = progress[ch.key] ?? 0;
            const barColor = getProgressColor(val);
            const textColor = getProgressTextColor(val);
            const chapterText = (notes[ch.key] || "").trim();
            const hasNote = chapterText.length > 0;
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
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-xs sm:text-sm font-semibold text-slate-800">
                        {ch.full}
                      </span>
                      {hasNote && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0 text-[10px] font-semibold text-indigo-700">
                          <FileText className="h-2.5 w-2.5" />
                          มีบันทึก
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
                          {hasNote ? "แก้ไขบันทึก" : "เพิ่มบันทึก"}
                        </span>
                      ) : hasNote ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          ดูบันทึก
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
                  <div className="border-t border-indigo-100 px-3.5 pb-3.5 pt-3">
                    {editable ? (
                      <form onSubmit={handleSaveChapter} className="space-y-2.5">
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

                        {error && (
                          <p className="text-xs font-medium text-rose-600">
                            {error}
                          </p>
                        )}
                        {savedChapter === ch.key && (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            บันทึกเนื้อหา{ch.short}เรียบร้อยแล้ว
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
                      <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {hasNote
                          ? chapterText
                          : "นักศึกษายังไม่ได้เพิ่มบันทึกความคืบหน้าในบทนี้"}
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
          const isSelected = activeChapter === ch.key;

          return (
            <button
              key={ch.key}
              type="button"
              onClick={() => handleSelectChapter(ch.key)}
              title={`${ch.full}: ${val}% — คลิกเพื่อ${
                editable ? "บันทึก/แก้ไข" : "อ่าน"
              }ข้อความ`}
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
              <div className="mt-1.5 flex items-center justify-between text-[10px]">
                {hasNote ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                    <FileText className="h-2.5 w-2.5" />
                    มีบันทึก
                  </span>
                ) : editable ? (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Pencil className="h-2.5 w-2.5" />
                    จดบันทึก
                  </span>
                ) : (
                  <span className="text-slate-400">ว่าง</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {!activeChapter && editable && (
        <p className="text-[11px] text-indigo-600/90 flex items-center gap-1">
          <Pencil className="h-3 w-3 shrink-0" />
          คลิกที่ <strong>บทที่ 1–5</strong> ด้านบนเพื่อเปิดบันทึกและแก้ไขข้อความความคืบหน้าของแต่ละบทได้ทันที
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
            <form onSubmit={handleSaveChapter} className="space-y-2.5">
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

              {error && (
                <p className="text-xs font-medium text-rose-600">{error}</p>
              )}
              {savedChapter === activeChapter && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  บันทึกเนื้อหา{activeMeta.short}เรียบร้อยแล้ว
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
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {(notes[activeChapter] || "").trim() ||
                "ยังไม่มีบันทึกความคืบหน้าสำหรับบทนี้"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
