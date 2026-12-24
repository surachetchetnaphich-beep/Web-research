"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarClock,
  Check,
  ClipboardList,
  CornerDownRight,
  FileText,
  FlaskConical,
  Lightbulb,
  MessageSquarePlus,
  NotebookPen,
  Pencil,
  Printer,
  Reply,
  Send,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type {
  AuthUser,
  CommentItem,
  MeetingNoteItem,
  MeetingType,
  MilestoneDefinition,
  ThesisItem,
} from "@/types/thesis";
import {
  formatAdvisorNames,
  formatThaiDateTime,
  getCoAdvisors,
  getDegreeMeta,
  getMainAdvisors,
  getStatusMeta,
  isThesisSupervisedBy,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import { OverallProgressBadge } from "@/components/ProgressBars";
import ChapterNotesProgress from "@/components/ChapterNotesProgress";
import MeetingAppointmentBox from "@/components/MeetingBadge";
import MilestoneChecklist from "@/components/MilestoneChecklist";
import DraftLinksBar from "@/components/DraftLinksBar";
import MentorBadge from "@/components/MentorBadge";
import ProgressTrendChart from "@/components/ProgressTrendChart";
import RevisionTasksPanel from "@/components/RevisionTasksPanel";
import { buildAiChatPromptUrl } from "@/lib/ai-agent-shared";

interface StudentDetailClientProps {
  user: AuthUser;
  initialThesis: ThesisItem;
  milestoneDefinitions?: MilestoneDefinition[];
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
  milestoneDefinitions,
}: StudentDetailClientProps) {
  const [comments, setComments] = useState<CommentItem[]>(
    initialThesis.comments || []
  );
  const [meetingNotes, setMeetingNotes] = useState<MeetingNoteItem[]>(
    initialThesis.meetingNotes || []
  );
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteSummary, setEditNoteSummary] = useState("");
  const [editNoteNextAction, setEditNoteNextAction] = useState("");
  const [editNoteDate, setEditNoteDate] = useState("");
  const [editNoteType, setEditNoteType] = useState<MeetingType>("IN_CLASS");
  const [savingNoteEdit, setSavingNoteEdit] = useState(false);

  function toLocalInputValue(iso?: string | null): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
      d.getDate()
    )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function startEditNote(mn: MeetingNoteItem) {
    setEditingNoteId(mn.id);
    setEditNoteSummary(mn.summary);
    setEditNoteNextAction(mn.nextAction || "");
    setEditNoteDate(toLocalInputValue(mn.meetingDate));
    setEditNoteType(mn.meetingType === "ONLINE" ? "ONLINE" : "IN_CLASS");
  }

  async function handleSaveNoteEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingNoteId || !editNoteSummary.trim()) return;
    setSavingNoteEdit(true);
    try {
      const parsedDate = editNoteDate ? new Date(editNoteDate) : null;
      const res = await fetch(`/api/meeting-notes/${editingNoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: editNoteSummary.trim(),
          nextAction: editNoteNextAction.trim(),
          meetingType: editNoteType,
          meetingDate:
            parsedDate && !Number.isNaN(parsedDate.getTime())
              ? parsedDate.toISOString()
              : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.meetingNote) {
        setMeetingNotes((prev) =>
          prev
            .map((m) => (m.id === editingNoteId ? data.meetingNote : m))
            .sort(
              (a, b) =>
                new Date(b.meetingDate).getTime() -
                new Date(a.meetingDate).getTime()
            )
        );
        setEditingNoteId(null);
      }
    } finally {
      setSavingNoteEdit(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!window.confirm("ยืนยันการลบบันทึกการให้คำปรึกษารายการนี้?")) return;
    const res = await fetch(`/api/meeting-notes/${noteId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMeetingNotes((prev) => prev.filter((m) => m.id !== noteId));
      if (editingNoteId === noteId) setEditingNoteId(null);
    }
  }
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("FEEDBACK");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Threaded Reply state
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);

  // Inline Edit state (works for both top-level comments and replies)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingParentId, setEditingParentId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState("FEEDBACK");
  const [savingEdit, setSavingEdit] = useState(false);

  function wasEdited(item: { createdAt: string; updatedAt?: string }): boolean {
    if (!item.updatedAt) return false;
    const diff =
      new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime();
    return diff > 2000;
  }

  function startEditComment(item: CommentItem, parentId: string | null = null) {
    setError("");
    setReplyingToId(null);
    setEditingCommentId(item.id);
    setEditingParentId(parentId);
    setEditContent(item.content);
    setEditCategory(item.category || "FEEDBACK");
  }

  function cancelEditComment() {
    setEditingCommentId(null);
    setEditingParentId(null);
    setEditContent("");
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingCommentId || !editContent.trim()) return;
    setError("");
    setSavingEdit(true);
    try {
      const payload: { content: string; category?: string } = {
        content: editContent.trim(),
      };
      if (!editingParentId) {
        payload.category = editCategory;
      }

      const res = await fetch(`/api/comments/${editingCommentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถบันทึกการแก้ไขได้");
        return;
      }

      const updated = data.comment as CommentItem;
      if (editingParentId) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === editingParentId
              ? {
                  ...c,
                  replies: (c.replies || []).map((r) =>
                    r.id === updated.id
                      ? {
                          ...r,
                          content: updated.content,
                          updatedAt: updated.updatedAt,
                        }
                      : r
                  ),
                }
              : c
          )
        );
      } else {
        setComments((prev) =>
          prev.map((c) =>
            c.id === updated.id
              ? {
                  ...c,
                  content: updated.content,
                  category: updated.category,
                  updatedAt: updated.updatedAt,
                }
              : c
          )
        );
      }

      cancelEditComment();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSavingEdit(false);
    }
  }

  const statusMeta = getStatusMeta(initialThesis.status);
  const mainAdvisors = getMainAdvisors(initialThesis);
  const coAdvisors = getCoAdvisors(initialThesis);
  const canManageProgress =
    user.role === "ADMIN" ||
    user.role === "ADVISOR" ||
    (user.role === "CO_ADVISOR" &&
      isThesisSupervisedBy(initialThesis, user.id));
  const canComment =
    user.role === "ADMIN" ||
    user.role === "ADVISOR" ||
    user.role === "CO_ADVISOR";
  const isOwnerStudent =
    user.role === "STUDENT" && initialThesis.studentId === user.id;
  const canReply = canComment || isOwnerStudent;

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
      setComments((prev) => [{ ...data.comment, replies: [] }, ...prev]);
      setContent("");
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReply(e: FormEvent, parentId: string) {
    e.preventDefault();
    if (!replyContent.trim()) return;
    setError("");
    setSubmittingReply(true);
    try {
      const res = await fetch(`/api/theses/${initialThesis.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyContent, parentId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถส่งคำตอบกลับได้");
        return;
      }
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId
            ? { ...c, replies: [...(c.replies || []), data.comment] }
            : c
        )
      );
      setReplyContent("");
      setReplyingToId(null);
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmittingReply(false);
    }
  }

  async function handleDeleteComment(commentId: string, parentId?: string | null) {
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (res.ok) {
      if (parentId) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === parentId
              ? {
                  ...c,
                  replies: (c.replies || []).filter((r) => r.id !== commentId),
                }
              : c
          )
        );
      } else {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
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

        <div className="flex flex-wrap items-center gap-2">
          {canComment && (
            <Link
              href={`/chat?peer=${initialThesis.studentId}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
            >
              <MessageSquarePlus className="h-4 w-4" />
              ทักแชตนักศึกษา
            </Link>
          )}
          {isOwnerStudent && (
            <Link
              href={
                initialThesis.advisor
                  ? `/chat?peer=${initialThesis.advisor.id}`
                  : "/chat"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
            >
              <MessageSquarePlus className="h-4 w-4" />
              แชตกับอาจารย์
            </Link>
          )}
          {(canComment || isOwnerStudent) && (
            <Link
              href={buildAiChatPromptUrl(
                isOwnerStudent
                  ? "ช่วยเตรียมประเด็นสรุปความคืบหน้า รายการ Revision Checklist ที่ค้าง และคำถามสำคัญสำหรับเข้าพบอาจารย์ครั้งถัดไปให้ฉันหน่อย"
                  : `ช่วยสรุป Pre-meeting Brief ของนักศึกษา "${initialThesis.student.name}"${
                      initialThesis.student.studentCode
                        ? ` (รหัส ${initialThesis.student.studentCode})`
                        : ""
                    } โดยสรุปความคืบหน้าบทที่ 1–5 ประวัติลิงก์ Revise รายการ Revision Checklist ที่ค้างหรือรอตรวจ คอมเมนต์ล่าสุด และประเด็นที่ควรสอบถามในการพบครั้งถัดไป`
              )}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {isOwnerStudent
                ? "AI เตรียมพบอาจารย์"
                : "AI สรุป Brief ก่อนเข้าพบ"}
            </Link>
          )}
          {(canComment || isOwnerStudent) && (
            <Link
              href={`/students/${initialThesis.id}/report`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
            >
              <Printer className="h-4 w-4" />
              พิมพ์ / บันทึก PDF สรุป
            </Link>
          )}
          {user.role === "STUDENT" &&
            !isOwnerStudent &&
            initialThesis.mentorInfo?.isMentor && (
              <Link
                href={`/mentor?ask=${initialThesis.studentId}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
              >
                <Award className="h-4 w-4" />
                ขอคำแนะนำจาก Mentor ท่านนี้
              </Link>
            )}
          {canManageProgress && (
            <Link
              href={`/advisor?student=${initialThesis.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <SlidersHorizontal className="h-4 w-4" />
              อัปเดต % ความคืบหน้า & วันนัดพบ
            </Link>
          )}
          {isOwnerStudent && (
            <Link
              href="/my-thesis"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <BookOpen className="h-4 w-4" />
              แก้ไขข้อมูล ลิงก์เอกสาร และบันทึกของฉัน
            </Link>
          )}
        </div>
      </div>

      {/* Main Thesis Hero Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                  getDegreeMeta(initialThesis.degreeLevel).badgeClass
                }`}
              >
                {getDegreeMeta(initialThesis.degreeLevel).short}
              </span>
              <MentorBadge
                mentorInfo={initialThesis.mentorInfo}
                size="sm"
                showBestCount
              />
              <span className="rounded-full bg-indigo-50 border border-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                {initialThesis.researchArea}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
              {initialThesis.isFeatured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-0.5 text-xs font-bold text-white shadow-sm">
                  <Star className="h-3 w-3 fill-white" />
                  แบบอย่างที่อาจารย์แนะนำให้ศึกษา
                </span>
              )}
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
              {mainAdvisors.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-indigo-600 shrink-0" />
                  อาจารย์ที่ปรึกษาหลัก:{" "}
                  <strong className="text-slate-900">
                    {formatAdvisorNames(mainAdvisors)}
                  </strong>
                </span>
              )}
              {coAdvisors.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-teal-600 shrink-0" />
                  อาจารย์ที่ปรึกษาร่วม:{" "}
                  <strong className="text-slate-900">
                    {formatAdvisorNames(coAdvisors)}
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

        {/* Featured Role Model Note */}
        {initialThesis.isFeatured && initialThesis.featuredNote && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5">
            <Star className="h-4 w-4 text-amber-500 fill-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold">จุดเด่นที่อาจารย์แนะนำให้เพื่อนเข้าไปศึกษา:</strong>{" "}
              {initialThesis.featuredNote}
            </div>
          </div>
        )}

        {/* Next Meeting + Next Action Callout */}
        <div className="mt-5 space-y-3">
          <MeetingAppointmentBox
            studentName={initialThesis.student.name}
            titleTh={initialThesis.titleTh}
            nextAction={initialThesis.nextAction}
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
        {/* Left: Progress + Draft Links + Milestones + Idea + Methodology */}
        <div className="lg:col-span-7 space-y-6">
          {/* Draft Links Section */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileText className="h-4 w-4 text-indigo-600" />
                ลิงก์เอกสารและร่างงานของนักศึกษา (Drafts & Resources)
              </h2>
              {isOwnerStudent && (
                <Link
                  href="/my-thesis"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  แก้ไขลิงก์
                </Link>
              )}
            </div>
            <DraftLinksBar
              manuscriptUrl={initialThesis.manuscriptUrl}
              slidesUrl={initialThesis.slidesUrl}
              repositoryUrl={initialThesis.repositoryUrl}
              hiddenByPrivacy={initialThesis.linksHiddenByPrivacy}
              showPrivacyBadge={canComment || isOwnerStudent}
              isSharedWithPeers={initialThesis.shareLinksWithPeers}
            />
          </section>

          {/* Detailed Chapter 1-5 */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              ความคืบหน้ารายบท (Chapter 1–5 Progress)
            </h2>
            <ChapterNotesProgress
              thesisId={initialThesis.id}
              progress={initialThesis}
              initialChapterNotes={initialThesis.chapterNotes}
              initialChapterLinks={initialThesis.chapterLinks}
              editable={isOwnerStudent || canManageProgress}
              canEditLinks={isOwnerStudent}
              detailed
            />
          </section>

          {/* Revision Action Items Checklist */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <RevisionTasksPanel
              thesisId={initialThesis.id}
              initialTasks={initialThesis.revisionTasks || []}
              currentUserId={user.id}
              isOwnerStudent={isOwnerStudent}
              canVerify={canManageProgress}
            />
          </section>

          {/* Progress Trend Line Chart */}
          <ProgressTrendChart
            meetingNotes={meetingNotes}
            currentAverage={initialThesis.averageProgress}
            lastAdvisorUpdate={initialThesis.lastAdvisorUpdate}
          />

          {/* Graduate Milestones */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-3">
              <Award className="h-4 w-4 text-emerald-600" />
              Checklist เกณฑ์สำเร็จการศึกษา (Graduate Milestones)
            </h2>
            <MilestoneChecklist
              milestones={initialThesis}
              definitions={milestoneDefinitions}
            />
          </section>

          {/* Idea, Methodology, Notes */}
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

        {/* Right: Threaded Comments + Meeting Notes History */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MessageSquarePlus className="h-4 w-4 text-teal-600" />
                ข้อเสนอแนะและการตอบกลับ ({comments.length})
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

            {!canComment && error && (
              <p className="mb-3 text-xs text-rose-600">{error}</p>
            )}

            <div className="space-y-3.5">
              {comments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  ยังไม่มีข้อเสนอแนะเพิ่มเติมในขณะนี้
                </p>
              ) : (
                comments.map((c) => {
                  const cat = CATEGORY_META[c.category] || CATEGORY_META.FEEDBACK;
                  const canDelete = canManageProgress || c.author.id === user.id;
                  const canEdit =
                    c.author.id === user.id || user.role === "ADMIN";
                  const isEditingThis = editingCommentId === c.id;
                  const isReplyingHere = replyingToId === c.id;

                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2.5"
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
                            {wasEdited(c) && (
                              <span className="ml-1.5 text-[10px] text-slate-400 italic">
                                (แก้ไขแล้ว)
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${cat.style}`}
                          >
                            {cat.label}
                          </span>
                          {canEdit && !isEditingThis && (
                            <button
                              type="button"
                              onClick={() => startEditComment(c, null)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                              title="แก้ไขข้อเสนอแนะ"
                            >
                              <Pencil className="h-3 w-3" />
                              แก้ไข
                            </button>
                          )}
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

                      {isEditingThis ? (
                        <form onSubmit={handleSaveEdit} className="space-y-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(CATEGORY_META).map(([key, meta]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setEditCategory(key)}
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                  editCategory === key
                                    ? meta.style +
                                      " ring-2 ring-offset-1 ring-indigo-200"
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
                            autoFocus
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="w-full rounded-lg border border-indigo-300 bg-white p-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={cancelEditComment}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              <X className="h-3 w-3" />
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={savingEdit || !editContent.trim()}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" />
                              {savingEdit ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {c.content}
                        </p>
                      )}

                      {/* Replies Thread */}
                      {c.replies && c.replies.length > 0 && (
                        <div className="mt-2 space-y-2 pl-3.5 border-l-2 border-indigo-200">
                          {c.replies.map((reply) => {
                            const canDeleteReply =
                              canManageProgress || reply.author.id === user.id;
                            const canEditReply =
                              reply.author.id === user.id ||
                              user.role === "ADMIN";
                            const isEditingReply =
                              editingCommentId === reply.id;
                            return (
                              <div
                                key={reply.id}
                                className="rounded-lg border border-slate-200/80 bg-white p-2.5 space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <CornerDownRight className="h-3 w-3 text-indigo-400" />
                                    <span className="text-xs font-bold text-slate-800">
                                      {reply.author.name}
                                    </span>
                                    <span
                                      className={`rounded-full border px-1.5 py-0 text-[10px] font-medium ${getRoleBadgeColor(
                                        reply.author.role
                                      )}`}
                                    >
                                      {getRoleLabel(reply.author.role)}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    {canEditReply && !isEditingReply && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          startEditComment(reply, c.id)
                                        }
                                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                                        title="แก้ไขคำตอบกลับ"
                                      >
                                        <Pencil className="h-2.5 w-2.5" />
                                        แก้ไข
                                      </button>
                                    )}
                                    {canDeleteReply && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteComment(reply.id, c.id)
                                        }
                                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                        title="ลบคำตอบกลับ"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {isEditingReply ? (
                                  <form
                                    onSubmit={handleSaveEdit}
                                    className="space-y-2 pt-1"
                                  >
                                    <textarea
                                      rows={2}
                                      required
                                      autoFocus
                                      value={editContent}
                                      onChange={(e) =>
                                        setEditContent(e.target.value)
                                      }
                                      className="w-full rounded-lg border border-indigo-300 bg-white p-2 text-xs sm:text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                    />
                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={cancelEditComment}
                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                                      >
                                        <X className="h-3 w-3" />
                                        ยกเลิก
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={
                                          savingEdit || !editContent.trim()
                                        }
                                        className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                      >
                                        <Check className="h-3 w-3" />
                                        {savingEdit ? "กำลังบันทึก..." : "บันทึก"}
                                      </button>
                                    </div>
                                  </form>
                                ) : (
                                  <>
                                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                                      {reply.content}
                                    </p>
                                    <p className="text-[10px] text-slate-400">
                                      {formatThaiDateTime(reply.createdAt)}
                                      {wasEdited(reply) && (
                                        <span className="ml-1.5 italic">
                                          (แก้ไขแล้ว)
                                        </span>
                                      )}
                                    </p>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Reply Trigger & Inline Form */}
                      {canReply && (
                        <div className="pt-1">
                          {!isReplyingHere ? (
                            <button
                              type="button"
                              onClick={() => {
                                cancelEditComment();
                                setReplyingToId(c.id);
                                setReplyContent("");
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                            >
                              <Reply className="h-3.5 w-3.5" />
                              {isOwnerStudent
                                ? "ตอบกลับข้อเสนอแนะอาจารย์"
                                : "ตอบกลับ"}
                            </button>
                          ) : (
                            <form
                              onSubmit={(e) => handleSubmitReply(e, c.id)}
                              className="mt-2 space-y-2"
                            >
                              <textarea
                                rows={2}
                                required
                                autoFocus
                                value={replyContent}
                                onChange={(e) =>
                                  setReplyContent(e.target.value)
                                }
                                placeholder={
                                  isOwnerStudent
                                    ? "เช่น แก้ไขตามข้อเสนอแนะเรียบร้อยแล้วครับ/ค่ะ..."
                                    : "พิมพ์ข้อความตอบกลับ..."
                                }
                                className="w-full rounded-lg border border-indigo-300 bg-white p-2.5 text-xs sm:text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingToId(null);
                                    setReplyContent("");
                                  }}
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="submit"
                                  disabled={
                                    submittingReply || !replyContent.trim()
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                >
                                  <Send className="h-3 w-3" />
                                  {submittingReply ? "กำลังส่ง..." : "ส่งคำตอบ"}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                บันทึกการเข้าพบอาจารย์ ({meetingNotes.length} ครั้ง)
              </h2>
              {meetingNotes.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                    In-Class{" "}
                    {
                      meetingNotes.filter((m) => m.meetingType !== "ONLINE")
                        .length
                    }
                  </span>
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-700">
                    Online{" "}
                    {
                      meetingNotes.filter((m) => m.meetingType === "ONLINE")
                        .length
                    }
                  </span>
                </div>
              )}
            </div>

            {meetingNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                ยังไม่มีประวัติบันทึกการเข้าพบอาจารย์
              </p>
            ) : (
              <div className="space-y-4">
                {meetingNotes.map((mn, idx) => {
                  const canEditNote =
                    canManageProgress || mn.author.id === user.id;
                  const isEditingThisNote = editingNoteId === mn.id;
                  const sessionNo = meetingNotes.length - idx;
                  const isOnline = mn.meetingType === "ONLINE";
                  return (
                    <div
                      key={mn.id}
                      className="relative pl-4 border-l-2 border-indigo-200 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                            ครั้งที่ {sessionNo}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0 text-[10px] font-semibold ${
                              isOnline
                                ? "border-violet-200 bg-violet-50 text-violet-700"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {isOnline ? "Online" : "In-Class"}
                          </span>
                          <span className="font-semibold text-indigo-700">
                            {formatThaiDateTime(mn.meetingDate)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                            เฉลี่ย ณ วันนั้น: {mn.snapshotAvg}%
                          </span>
                          {canEditNote && !isEditingThisNote && (
                            <button
                              type="button"
                              onClick={() => startEditNote(mn)}
                              className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                              title="แก้ไขบันทึกการเข้าพบ"
                            >
                              <Pencil className="h-3 w-3" />
                              แก้ไข
                            </button>
                          )}
                          {canEditNote && (
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(mn.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="ลบบันทึกการเข้าพบ"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditingThisNote ? (
                        <form
                          onSubmit={handleSaveNoteEdit}
                          className="space-y-2 pt-1"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="datetime-local"
                              value={editNoteDate}
                              onChange={(e) => setEditNoteDate(e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                            />
                            <select
                              value={editNoteType}
                              onChange={(e) =>
                                setEditNoteType(e.target.value as MeetingType)
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
                            >
                              <option value="IN_CLASS">
                                In-Class (ออนไซต์)
                              </option>
                              <option value="ONLINE">Online</option>
                            </select>
                          </div>
                          <textarea
                            rows={3}
                            required
                            autoFocus
                            value={editNoteSummary}
                            onChange={(e) => setEditNoteSummary(e.target.value)}
                            className="w-full rounded-lg border border-indigo-300 bg-white p-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                          <input
                            type="text"
                            value={editNoteNextAction}
                            onChange={(e) =>
                              setEditNoteNextAction(e.target.value)
                            }
                            placeholder="เป้าหมายถัดไป (Next Action — ไม่บังคับ)"
                            className="w-full rounded-lg border border-amber-300 bg-amber-50/40 px-2.5 py-1.5 text-xs text-slate-800 focus:border-amber-500 focus:bg-white focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              <X className="h-3 w-3" />
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={
                                savingNoteEdit || !editNoteSummary.trim()
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" />
                              {savingNoteEdit ? "กำลังบันทึก..." : "บันทึก"}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                            {mn.summary}
                          </p>
                          {mn.nextAction && (
                            <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
                              <strong>เป้าหมายถัดไป:</strong> {mn.nextAction}
                            </p>
                          )}
                        </>
                      )}

                      <p className="text-[11px] text-slate-400">
                        บันทึกโดย {mn.author.name}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
