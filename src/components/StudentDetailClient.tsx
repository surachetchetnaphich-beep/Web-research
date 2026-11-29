"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  ClipboardList,
  FlaskConical,
  Lightbulb,
  MessageSquarePlus,
  NotebookPen,
  Send,
  SlidersHorizontal,
  Trash2,
  UserCheck,
} from "lucide-react";
import type { AuthUser, CommentItem, ThesisItem } from "@/types/thesis";
import { formatThaiDateTime, getStatusMeta } from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import {
  ChapterProgressBars,
  OverallProgressBadge,
} from "@/components/ProgressBars";
import MeetingAppointmentBox from "@/components/MeetingBadge";

interface StudentDetailClientProps {
  user: AuthUser;
  initialThesis: ThesisItem;
}

const CATEGORY_META: Record<string, { label: string; style: string }> = {
  FEEDBACK: {
    label: "ข้อเสนอแนะวิชาการ",
    style: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  SUGGESTION: {
    label: "คำแนะนำเพิ่มเติม",
    style: "bg-teal-50 text-teal-700 border-teal-200",
  },
  QUESTION: {
    label: "ประเด็นคำถาม",
    style: "bg-amber-50 text-amber-700 border-amber-200",
  },
};

export default function StudentDetailClient({
  user,
  initialThesis,
}: StudentDetailClientProps) {
  const [comments, setComments] = useState<CommentItem[]>(
    initialThesis.comments || []
  );
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("FEEDBACK");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const statusMeta = getStatusMeta(initialThesis.status);
  const canManageProgress = user.role === "ADMIN" || user.role === "ADVISOR";
  const canComment =
    user.role === "ADMIN" ||
    user.role === "ADVISOR" ||
    user.role === "CO_ADVISOR";
  const isOwnerStudent =
    user.role === "STUDENT" && initialThesis.studentId === user.id;

  async function handleAddComment(e: FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/theses/${initialThesis.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, category }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถส่งข้อเสนอแนะได้");
        return;
      }
      setComments((prev) => [data.comment, ...prev]);
      setContent("");
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  }

  return (
    <div className="space-y-6">
      {/* Back + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับไปหน้าภาพรวมกลุ่มวิจัย
        </Link>

        <div className="flex items-center gap-2">
          {canManageProgress && (
            <Link
              href={`/advisor?student=${initialThesis.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <SlidersHorizontal className="h-4 w-4" />
              อัปเดต % ความคืบหน้า & บันทึกการให้คำปรึกษา
            </Link>
          )}
          {isOwnerStudent && (
            <Link
              href="/my-thesis"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <BookOpen className="h-4 w-4" />
              แก้ไขข้อมูลและบันทึกของฉัน
            </Link>
          )}
        </div>
      </div>

      {/* Main Thesis Hero Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-50 border border-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                {initialThesis.researchArea}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
              {initialThesis.student.studentCode && (
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                  รหัส {initialThesis.student.studentCode}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {initialThesis.titleTh}
            </h1>
            {initialThesis.titleEn && (
              <p className="text-sm text-slate-500">{initialThesis.titleEn}</p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-slate-600">
              <span>
                นักศึกษา:{" "}
                <strong className="text-slate-900">
                  {initialThesis.student.name}
                </strong>{" "}
                ({initialThesis.student.email})
              </span>
              {initialThesis.advisor && (
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  อาจารย์ที่ปรึกษาหลัก:{" "}
                  <strong className="text-slate-900">
                    {initialThesis.advisor.name}
                  </strong>
                </span>
              )}
              {initialThesis.coAdvisor && (
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-teal-600" />
                  อาจารย์ที่ปรึกษาร่วม:{" "}
                  <strong className="text-slate-900">
                    {initialThesis.coAdvisor.name}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
            <OverallProgressBadge value={initialThesis.averageProgress} />
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <CalendarClock className="h-3.5 w-3.5" />
              อัปเดตล่าสุด: {formatThaiDateTime(initialThesis.lastAdvisorUpdate)}
            </span>
          </div>
        </div>

        {/* Next Meeting + Next Action Callout */}
        <div className="mt-5 space-y-3">
          <MeetingAppointmentBox
            nextMeetingAt={initialThesis.nextMeetingAt}
            nextMeetingType={initialThesis.nextMeetingType}
            nextMeetingLocation={initialThesis.nextMeetingLocation}
          />

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-900 mb-1">
              <ClipboardList className="h-4 w-4" />
              สิ่งที่ต้องเตรียมในครั้งต่อไป (Next Action / Preparation)
            </div>
            <p className="text-sm text-amber-950 leading-relaxed">
              {initialThesis.nextAction || "ยังไม่มีรายการที่ระบุไว้"}
            </p>
          </div>
        </div>
      </section>

      {/* Two Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Progress + Idea + Methodology + Student Notes */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              ความคืบหน้ารายบท (Chapter 1–5 Progress)
            </h2>
            <ChapterProgressBars progress={initialThesis} detailed />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-5">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-indigo-800 mb-2">
                <Lightbulb className="h-4 w-4" />
                สรุปไอเดียและจุดเด่นของงานวิจัย (Research Idea)
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {initialThesis.ideaSummary}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-teal-800 mb-2">
                <FlaskConical className="h-4 w-4" />
                ระเบียบวิธีวิจัย (Methodology)
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {initialThesis.methodology}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-800 mb-2">
                <NotebookPen className="h-4 w-4 text-slate-500" />
                บันทึกความคืบหน้าส่วนตัวของนักศึกษา (Student Reflection)
              </h2>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {initialThesis.studentNotes || "นักศึกษายังไม่ได้เพิ่มบันทึกส่วนตัว"}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Comments + Meeting Notes History */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MessageSquarePlus className="h-4 w-4 text-teal-600" />
                ข้อเสนอแนะจากอาจารย์ ({comments.length})
              </h2>
            </div>

            {canComment && (
              <form onSubmit={handleAddComment} className="mb-5 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {Object.entries(CATEGORY_META).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategory(key)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        category === key
                          ? meta.style + " ring-2 ring-offset-1 ring-indigo-200"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="พิมพ์ข้อเสนอแนะ คำแนะนำด้านระเบียบวิธีวิจัย หรือคำถามให้นักศึกษา..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />

                {error && <p className="text-xs text-rose-600">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting || !content.trim()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "กำลังบันทึก..." : "ส่งข้อเสนอแนะ"}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {comments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  ยังไม่มีข้อเสนอแนะเพิ่มเติมในขณะนี้
                </p>
              ) : (
                comments.map((c) => {
                  const cat = CATEGORY_META[c.category] || CATEGORY_META.FEEDBACK;
                  const canDelete = canManageProgress || c.author.id === user.id;
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {c.author.name}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0 text-[10px] font-medium ${getRoleBadgeColor(
                                c.author.role
                              )}`}
                            >
                              {getRoleLabel(c.author.role)}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {formatThaiDateTime(c.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${cat.style}`}
                          >
                            {cat.label}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="ลบข้อเสนอแนะ"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {c.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              ประวัติการให้คำปรึกษา (Meeting Notes)
            </h2>

            {!initialThesis.meetingNotes ||
            initialThesis.meetingNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                ยังไม่มีประวัติบันทึกการให้คำปรึกษา
              </p>
            ) : (
              <div className="space-y-4">
                {initialThesis.meetingNotes.map((mn) => (
                  <div
                    key={mn.id}
                    className="relative pl-4 border-l-2 border-indigo-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-indigo-700">
                        {formatThaiDateTime(mn.meetingDate)}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                        ความคืบหน้า ณ วันนั้น: {mn.snapshotAvg}%
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {mn.summary}
                    </p>
                    {mn.nextAction && (
                      <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
                        <strong>เป้าหมายถัดไป:</strong> {mn.nextAction}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      บันทึกโดย {mn.author.name}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
