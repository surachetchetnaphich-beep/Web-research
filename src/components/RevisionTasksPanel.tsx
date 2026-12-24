"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { RevisionTaskItem, RevisionTaskStatus } from "@/types/thesis";
import { CHAPTER_LABELS, formatThaiDate } from "@/lib/thesis-utils";

interface RevisionTasksPanelProps {
  thesisId: string;
  initialTasks: RevisionTaskItem[];
  currentUserId: string;
  isOwnerStudent: boolean;
  canVerify: boolean; // Admin, Advisor, or Supervised Co-Advisor
  compact?: boolean;
}

const CHAPTER_SHORT_MAP: Record<string, string> = {
  GENERAL: "ทั่วไป",
  chapter1: "บทที่ 1",
  chapter2: "บทที่ 2",
  chapter3: "บทที่ 3",
  chapter4: "บทที่ 4",
  chapter5: "บทที่ 5",
};

const STATUS_META: Record<
  RevisionTaskStatus,
  { label: string; badgeClass: string }
> = {
  TODO: {
    label: "รอแก้ไข",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  STUDENT_DONE: {
    label: "แก้แล้ว · รออาจารย์ตรวจ",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  VERIFIED: {
    label: "ตรวจรับรองแล้ว",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

export default function RevisionTasksPanel({
  thesisId,
  initialTasks,
  currentUserId,
  isOwnerStudent,
  canVerify,
  compact = false,
}: RevisionTasksPanelProps) {
  const router = useRouter();
  const canAdd = isOwnerStudent || canVerify;

  const [tasks, setTasks] = useState<RevisionTaskItem[]>(initialTasks);
  const [filter, setFilter] = useState<"ALL" | RevisionTaskStatus>("ALL");
  const [showAddForm, setShowAddForm] = useState(false);

  // New task form
  const [title, setTitle] = useState("");
  const [chapter, setChapter] = useState("GENERAL");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // AI Extract Checklist (Human-in-the-loop) state
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiSourceText, setAiSourceText] = useState("");
  const [extractingAi, setExtractingAi] = useState(false);
  const [savingAiBatch, setSavingAiBatch] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<
    Array<{
      key: string;
      selected: boolean;
      title: string;
      chapter: string;
      note: string;
    }>
  >([]);

  const counts = useMemo(() => {
    const todo = tasks.filter((t) => t.status === "TODO").length;
    const done = tasks.filter((t) => t.status === "STUDENT_DONE").length;
    const verified = tasks.filter((t) => t.status === "VERIFIED").length;
    return { total: tasks.length, todo, done, verified };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const base =
      filter === "ALL" ? tasks : tasks.filter((t) => t.status === filter);
    // Sort: TODO -> STUDENT_DONE -> VERIFIED
    const order: Record<RevisionTaskStatus, number> = {
      TODO: 0,
      STUDENT_DONE: 1,
      VERIFIED: 2,
    };
    return [...base].sort((a, b) => {
      if (order[a.status] !== order[b.status]) {
        return order[a.status] - order[b.status];
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [tasks, filter]);

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || adding) return;
    setAdding(true);
    setError("");
    try {
      const res = await fetch(`/api/theses/${thesisId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          chapter,
          note: note.trim(),
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถเพิ่มรายการแก้ไขได้");
        return;
      }
      setTasks((prev) => [data.task as RevisionTaskItem, ...prev]);
      setTitle("");
      setNote("");
      setDueDate("");
      setChapter("GENERAL");
      setShowAddForm(false);
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setAdding(false);
    }
  }

  async function handleChangeStatus(
    task: RevisionTaskItem,
    nextStatus: RevisionTaskStatus
  ) {
    setBusyId(task.id);
    setError("");
    try {
      const res = await fetch(`/api/theses/${thesisId}/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถอัปเดตสถานะได้");
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? (data.task as RevisionTaskItem) : t))
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleExtractFromAi() {
    if (extractingAi) return;
    setExtractingAi(true);
    setError("");
    setAiSuggestions([]);
    try {
      const res = await fetch("/api/ai/extract-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thesisId,
          sourceText: aiSourceText.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถแตก Checklist ด้วย AI ได้");
        return;
      }
      if (!Array.isArray(data.tasks) || data.tasks.length === 0) {
        setError(
          data.error || "ไม่พบรายการแก้ไขเพิ่มเติมจากข้อมูลล่าสุด"
        );
        return;
      }
      setAiSuggestions(
        data.tasks.map(
          (
            t: { title: string; chapter: string; note?: string },
            idx: number
          ) => ({
            key: `ai-${Date.now()}-${idx}`,
            selected: true,
            title: t.title,
            chapter: t.chapter || "GENERAL",
            note: t.note || "",
          })
        )
      );
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ AI");
    } finally {
      setExtractingAi(false);
    }
  }

  async function handleConfirmAiSuggestions() {
    const picked = aiSuggestions.filter(
      (s) => s.selected && s.title.trim().length > 0
    );
    if (picked.length === 0 || savingAiBatch) return;
    setSavingAiBatch(true);
    setError("");
    try {
      const createdList: RevisionTaskItem[] = [];
      for (const item of picked) {
        const res = await fetch(`/api/theses/${thesisId}/tasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: item.title.trim(),
            chapter: item.chapter,
            note: item.note.trim(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.task) createdList.push(data.task as RevisionTaskItem);
        }
      }
      if (createdList.length > 0) {
        setTasks((prev) => [...createdList.reverse(), ...prev]);
        setAiSuggestions([]);
        setAiSourceText("");
        setShowAiPanel(false);
        router.refresh();
      }
    } catch {
      setError("ไม่สามารถบันทึกรายการที่เลือกได้");
    } finally {
      setSavingAiBatch(false);
    }
  }

  async function handleDeleteTask(task: RevisionTaskItem) {
    if (!window.confirm(`ต้องการลบรายการ "${task.title}" ใช่หรือไม่?`)) return;
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/theses/${thesisId}/tasks/${task.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  const progressPct =
    counts.total > 0 ? Math.round((counts.verified / counts.total) * 100) : 0;

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900">
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
            Checklist รายการแก้ไขค้างส่ง (Revision Action Items)
          </span>
          {counts.total > 0 && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums">
              รับรองแล้ว {counts.verified}/{counts.total}
            </span>
          )}
          {counts.done > 0 && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
              รออาจารย์ตรวจ {counts.done}
            </span>
          )}
        </div>

        {canAdd && (
          <div className="flex flex-wrap items-center gap-1.5">
            {!compact && (
              <button
                type="button"
                onClick={() => {
                  setShowAiPanel((prev) => !prev);
                  setError("");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI แตกจากบันทึก/คอมเมนต์
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มรายการแก้ไข
            </button>
          </div>
        )}
      </div>

      {counts.total > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}

      {/* Human-in-the-loop AI Checklist Extractor Panel */}
      {showAiPanel && canAdd && !compact && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-950">
                <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                ให้ AI ช่วยแตกประเด็นเป็นรายการ Checklist (ตรวจสอบและยืนยันก่อนบันทึก)
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                เว้นว่างไว้เพื่อดึงจากบันทึกการพบอาจารย์และคอมเมนต์ล่าสุดอัตโนมัติ หรือวางข้อความคำแนะนำที่ต้องการแตกด้านล่าง
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAiPanel(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <textarea
            rows={2}
            maxLength={4000}
            value={aiSourceText}
            onChange={(e) => setAiSourceText(e.target.value)}
            placeholder="(ไม่บังคับ) วางบันทึกการประชุมหรือคำแนะนำของอาจารย์ หรือเว้นว่างเพื่อดึงข้อมูลล่าสุดจากระบบ..."
            className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={extractingAi}
              onClick={handleExtractFromAi}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {extractingAi ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  กำลังวิเคราะห์ประเด็นแก้ไข...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiSourceText.trim()
                    ? "แตก Checklist จากข้อความนี้"
                    : "ดึงและแตกจากบันทึก/คอมเมนต์ล่าสุด"}
                </>
              )}
            </button>
          </div>

          {aiSuggestions.length > 0 && (
            <div className="rounded-xl border border-violet-200 bg-white p-3 space-y-2.5">
              <p className="text-xs font-bold text-slate-800">
                รายการที่ AI เสนอ ({aiSuggestions.filter((s) => s.selected).length}/
                {aiSuggestions.length} ข้อ) — ติ๊กเลือกหรือแก้ไขข้อความก่อนกดยืนยัน:
              </p>
              <div className="space-y-2">
                {aiSuggestions.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2"
                  >
                    <label className="inline-flex items-center gap-2 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          setAiSuggestions((prev) =>
                            prev.map((s) =>
                              s.key === item.key
                                ? { ...s, selected: e.target.checked }
                                : s
                            )
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500 shrink-0"
                      />
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          setAiSuggestions((prev) =>
                            prev.map((s) =>
                              s.key === item.key
                                ? { ...s, title: e.target.value }
                                : s
                            )
                          )
                        }
                        className="flex-1 min-w-0 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-violet-500 focus:outline-none"
                      />
                    </label>
                    <select
                      value={item.chapter}
                      onChange={(e) =>
                        setAiSuggestions((prev) =>
                          prev.map((s) =>
                            s.key === item.key
                              ? { ...s, chapter: e.target.value }
                              : s
                          )
                        )
                      }
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 shrink-0"
                    >
                      <option value="GENERAL">ทั่วไป</option>
                      {CHAPTER_LABELS.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.short}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAiSuggestions([])}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ล้างรายการเสนอ
                </button>
                <button
                  type="button"
                  disabled={
                    savingAiBatch ||
                    aiSuggestions.filter((s) => s.selected && s.title.trim())
                      .length === 0
                  }
                  onClick={handleConfirmAiSuggestions}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {savingAiBatch
                    ? "กำลังเพิ่มลง Checklist..."
                    : `ยืนยันเพิ่ม ${
                        aiSuggestions.filter((s) => s.selected).length
                      } รายการลง Checklist`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Add Form */}
      {showAddForm && canAdd && (
        <form
          onSubmit={handleAddTask}
          className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-6">
              <input
                type="text"
                required
                maxLength={240}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ระบุสิ่งที่ต้องแก้ไข เช่น เพิ่มตารางเปรียบเทียบ Baseline บทที่ 4..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <select
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="GENERAL">ทั่วไป / ทั้งเล่ม</option>
                {CHAPTER_LABELS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.short}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                title="กำหนดส่ง (ไม่บังคับ)"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <input
            type="text"
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="รายละเอียดเพิ่มเติม / หน้าหรือหัวข้อที่ต้องแก้ (ไม่บังคับ)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={adding || !title.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {adding ? "กำลังบันทึก..." : "เพิ่มลง Checklist"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Pills (non-compact mode when there are items) */}
      {!compact && counts.total > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {(
            [
              { key: "ALL", label: `ทั้งหมด (${counts.total})` },
              { key: "TODO", label: `รอแก้ไข (${counts.todo})` },
              { key: "STUDENT_DONE", label: `รออาจารย์ตรวจ (${counts.done})` },
              { key: "VERIFIED", label: `รับรองแล้ว (${counts.verified})` },
            ] as { key: "ALL" | RevisionTaskStatus; label: string }[]
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-2.5 py-0.5 transition-colors ${
                filter === f.key
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-4 text-center text-xs text-slate-500">
          {counts.total === 0
            ? "ยังไม่มีรายการแก้ไขค้างส่งใน Checklist — อาจารย์หรือนักศึกษาสามารถกด 'เพิ่มรายการแก้ไข' เพื่อติดตามงานแต่ละข้อได้"
            : "ไม่มีรายการในสถานะที่เลือก"}
        </p>
      ) : (
        <div className="space-y-2">
          {(compact ? filteredTasks.slice(0, 5) : filteredTasks).map((task) => {
            const meta = STATUS_META[task.status];
            const isBusy = busyId === task.id;
            const canDelete =
              canVerify || task.createdBy.id === currentUserId;

            return (
              <div
                key={task.id}
                className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 transition-colors ${
                  task.status === "VERIFIED"
                    ? "border-emerald-200/80 bg-emerald-50/30"
                    : task.status === "STUDENT_DONE"
                    ? "border-amber-200/90 bg-amber-50/40"
                    : "border-slate-200/90 bg-white"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="mt-0.5 shrink-0">
                    {task.status === "VERIFIED" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : task.status === "STUDENT_DONE" ? (
                      <Clock className="h-4 w-4 text-amber-600" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-300" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-indigo-50 border border-indigo-200/70 px-1.5 py-0 text-[10px] font-bold text-indigo-700">
                        {CHAPTER_SHORT_MAP[task.chapter] || "ทั่วไป"}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0 text-[10px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {task.dueDate && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-500">
                          <Calendar className="h-2.5 w-2.5" />
                          กำหนด {formatThaiDate(task.dueDate)}
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-xs sm:text-sm font-semibold leading-snug ${
                        task.status === "VERIFIED"
                          ? "line-through text-slate-500"
                          : "text-slate-900"
                      }`}
                    >
                      {task.title}
                    </p>

                    {task.note && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {task.note}
                      </p>
                    )}

                    <p className="text-[10px] text-slate-400">
                      เพิ่มโดย {task.createdBy.name} ·{" "}
                      {formatThaiDate(task.createdAt)}
                      {task.verifiedBy && task.verifiedAt && (
                        <span className="text-emerald-700 font-medium">
                          {" "}
                          · รับรองโดย {task.verifiedBy.name} (
                          {formatThaiDate(task.verifiedAt)})
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Workflow Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-6 sm:pl-0">
                  {isOwnerStudent && task.status === "TODO" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleChangeStatus(task, "STUDENT_DONE")}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      แก้เสร็จแล้ว (ส่งตรวจ)
                    </button>
                  )}

                  {isOwnerStudent && task.status === "STUDENT_DONE" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleChangeStatus(task, "TODO")}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      ย้อนกลับ
                    </button>
                  )}

                  {canVerify && task.status !== "VERIFIED" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleChangeStatus(task, "VERIFIED")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-3 w-3" />
                      ตรวจรับรอง ✓
                    </button>
                  )}

                  {canVerify && task.status !== "TODO" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleChangeStatus(task, "TODO")}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      ส่งกลับแก้ไข
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteTask(task)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      title="ลบรายการ"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
