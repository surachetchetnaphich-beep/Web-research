"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Crown,
  HelpCircle,
  MessageSquarePlus,
  Send,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  AuthUser,
  MentorProfileItem,
  MentorQuestionItem,
  ThesisMentorInfo,
} from "@/types/thesis";
import {
  formatThaiDateTime,
  getDegreeMeta,
} from "@/lib/thesis-utils";
import {
  getMentorChapterLabel,
  MENTOR_CHAPTER_OPTIONS,
} from "@/lib/mentor-utils";
import MentorBadge from "@/components/MentorBadge";
import UserAvatar from "@/components/UserAvatar";

interface MentorHubClientProps {
  user: AuthUser;
  thresholdPercent: number;
  myProgress: number;
  myMentorInfo: ThesisMentorInfo;
  initialMentors: MentorProfileItem[];
  initialQuestions: MentorQuestionItem[];
  initialAskMentorId?: string | null;
}

export default function MentorHubClient({
  user,
  thresholdPercent,
  myProgress,
  myMentorInfo,
  initialMentors,
  initialQuestions,
  initialAskMentorId,
}: MentorHubClientProps) {
  const isStudent = user.role === "STUDENT";
  const isAdmin = user.role === "ADMIN";
  const isMentor = isStudent && myMentorInfo.isMentor;
  const canAsk = isStudent && !isMentor;

  const [mentors, setMentors] = useState<MentorProfileItem[]>(initialMentors);
  const [questions, setQuestions] =
    useState<MentorQuestionItem[]>(initialQuestions);
  const [degreeTab, setDegreeTab] = useState<"ALL" | "MASTER" | "DOCTORAL">(
    "ALL"
  );
  const [filterTab, setFilterTab] = useState<
    "ALL" | "OPEN" | "RESOLVED" | "MINE"
  >("ALL");

  // Ask question form state
  const [askOpen, setAskOpen] = useState<boolean>(
    Boolean(canAsk && initialAskMentorId)
  );
  const [targetMentorId, setTargetMentorId] = useState<string>(
    initialAskMentorId || ""
  );
  const [chapter, setChapter] = useState<string>("GENERAL");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [submittingAsk, setSubmittingAsk] = useState(false);

  // Mentor answer form state (per question)
  const [answeringQuestionId, setAnsweringQuestionId] = useState<string | null>(
    null
  );
  const [answerDraft, setAnswerDraft] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [markingBestId, setMarkingBestId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  // Keep live myMentorInfo synced when mentors list updates
  const liveMyMentor = useMemo(() => {
    const found = mentors.find((m) => m.userId === user.id);
    if (!found) return myMentorInfo;
    return {
      isMentor: found.isMentor,
      isBestMentor: found.isBestMentor,
      bestAnswerCount: found.bestAnswerCount,
      answerCount: found.answerCount,
    };
  }, [mentors, user.id, myMentorInfo]);

  const visibleMentors = useMemo(() => {
    if (isStudent || degreeTab === "ALL") return mentors;
    return mentors.filter((m) => m.degreeLevel === degreeTab);
  }, [mentors, isStudent, degreeTab]);

  const visibleQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (!isStudent && degreeTab !== "ALL" && q.degreeLevel !== degreeTab) {
        return false;
      }
      if (filterTab === "OPEN" && q.status !== "OPEN") return false;
      if (filterTab === "RESOLVED" && q.status !== "RESOLVED") return false;
      if (filterTab === "MINE") {
        if (canAsk && q.askerId !== user.id) return false;
        if (
          isMentor &&
          q.targetMentorId !== user.id &&
          !q.answers.some((a) => a.mentorId === user.id)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [questions, isStudent, degreeTab, filterTab, canAsk, isMentor, user.id]);

  function openAskForMentor(mentorUserId = "") {
    setTargetMentorId(mentorUserId);
    setAskOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleCreateQuestion(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSubmittingAsk(true);
    try {
      const res = await fetch("/api/mentor/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          chapter,
          targetMentorId: targetMentorId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถส่งคำขอคำแนะนำได้");
        return;
      }
      setQuestions((prev) => [data.question, ...prev]);
      setTitle("");
      setContent("");
      setChapter("GENERAL");
      setTargetMentorId("");
      setAskOpen(false);
      showToast(
        "success",
        "ส่งคำขอคำแนะนำเรียบร้อยแล้ว! Mentor ในระดับหลักสูตรของคุณจะเห็นคำถามทันที"
      );
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmittingAsk(false);
    }
  }

  async function handleSubmitAnswer(e: FormEvent, questionId: string) {
    e.preventDefault();
    if (!answerDraft.trim()) return;
    setSubmittingAnswer(true);
    try {
      const res = await fetch(`/api/mentor/questions/${questionId}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: answerDraft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถส่งคำแนะนำได้");
        return;
      }
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? { ...q, answers: [...q.answers, data.answer] }
            : q
        )
      );
      setMentors((prev) =>
        prev.map((m) =>
          m.userId === user.id ? { ...m, answerCount: m.answerCount + 1 } : m
        )
      );
      setAnswerDraft("");
      setAnsweringQuestionId(null);
      showToast("success", "ส่งคำแนะนำการวิจัยให้เพื่อนเรียบร้อยแล้ว ขอบคุณครับ!");
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmittingAnswer(false);
    }
  }

  async function handleMarkBestAnswer(
    questionId: string,
    answerId: string | null
  ) {
    setMarkingBestId(answerId || questionId);
    try {
      const res = await fetch(`/api/mentor/questions/${questionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bestAnswerId: answerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถบันทึกคำตอบยอดเยี่ยมได้");
        return;
      }

      const updatedMentors: MentorProfileItem[] = Array.isArray(data.mentors)
        ? data.mentors
        : mentors;
      const mentorMap = new Map(updatedMentors.map((m) => [m.userId, m]));

      setMentors(updatedMentors);
      setQuestions((prev) =>
        prev.map((q) => {
          const updatedAnswers = q.answers
            .map((a) => {
              const m = mentorMap.get(a.mentorId);
              const isBest =
                q.id === questionId ? a.id === answerId : a.isBest;
              return {
                ...a,
                isBest,
                mentor: m
                  ? {
                      ...a.mentor,
                      isMentor: m.isMentor,
                      isBestMentor: m.isBestMentor,
                      bestAnswerCount: m.bestAnswerCount,
                    }
                  : a.mentor,
              };
            })
            .sort((a, b) => {
              if (a.isBest !== b.isBest) return a.isBest ? -1 : 1;
              return (
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
              );
            });

          return q.id === questionId
            ? {
                ...q,
                bestAnswerId: answerId,
                status: answerId ? "RESOLVED" : "OPEN",
                answers: updatedAnswers,
              }
            : { ...q, answers: updatedAnswers };
        })
      );

      showToast(
        "success",
        answerId
          ? "บันทึกเป็น 'คำตอบที่เป็นประโยชน์สูงสุด' และอัปเดตอันดับ The Best Mentor เรียบร้อยแล้ว!"
          : "ยกเลิกการเลือกคำตอบยอดเยี่ยมแล้ว"
      );
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setMarkingBestId(null);
    }
  }

  async function handleDeleteQuestion(questionId: string) {
    if (!window.confirm("ยืนยันการลบคำถามขอคำแนะนำนี้?")) return;
    const res = await fetch(`/api/mentor/questions/${questionId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== questionId));
      showToast("success", "ลบคำถามเรียบร้อยแล้ว");
    }
  }

  async function handleDeleteAnswer(questionId: string, answerId: string) {
    if (!window.confirm("ยืนยันการลบคำแนะนำนี้?")) return;
    const res = await fetch(
      `/api/mentor/questions/${questionId}/answers?answerId=${answerId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setQuestions((prev) =>
        prev.map((q) => {
          if (q.id !== questionId) return q;
          const remaining = q.answers.filter((a) => a.id !== answerId);
          const removedBest = q.bestAnswerId === answerId;
          return {
            ...q,
            bestAnswerId: removedBest ? null : q.bestAnswerId,
            status: removedBest ? "OPEN" : q.status,
            answers: remaining,
          };
        })
      );
      showToast("success", "ลบคำแนะนำเรียบร้อยแล้ว");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Role Status */}
      <section className="rounded-2xl border border-violet-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-0.5 text-xs font-bold text-violet-800">
                <Award className="h-3.5 w-3.5" />
                ระบบพี่เลี้ยงวิจัย (Peer Mentor Hub)
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                เกณฑ์ Mentor: ความคืบหน้า ≥ {thresholdPercent}%
              </span>
              {isStudent && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    getDegreeMeta(user.degreeLevel).badgeClass
                  }`}
                >
                  เฉพาะกลุ่ม{getDegreeMeta(user.degreeLevel).short}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              แลกเปลี่ยนคำแนะนำการวิจัย & จัดอันดับ The Best Mentor
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
              นักศึกษาที่มีความคืบหน้าตั้งแต่ <strong>{thresholdPercent}%</strong> ขึ้นไปจะได้รับเครื่องหมาย{" "}
              <strong>Mentor</strong> เพื่อช่วยแนะแนวเพื่อนที่กำลังเริ่มต้น ส่วน Mentor ที่ได้รับเลือกเป็น{" "}
              <strong>คำตอบที่เป็นประโยชน์สูงสุด</strong> มากที่สุดในกลุ่มจะได้รับเครื่องหมาย{" "}
              <strong>The Best Mentor</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canAsk && (
              <button
                type="button"
                onClick={() => setAskOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                <MessageSquarePlus className="h-4 w-4" />
                {askOpen ? "ปิดฟอร์มขอคำแนะนำ" : "ขอคำแนะนำจาก Mentor"}
              </button>
            )}
            {isAdmin && (
              <Link
                href="/advisor?tab=branding"
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
              >
                <Settings className="h-3.5 w-3.5" />
                ปรับเกณฑ์ % Mentor ({thresholdPercent}%)
              </Link>
            )}
          </div>
        </div>

        {/* Personalized Student Banner */}
        {isStudent && (
          <div
            className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
              liveMyMentor.isBestMentor
                ? "border-amber-300 bg-amber-50/70"
                : isMentor
                ? "border-violet-200 bg-violet-50/60"
                : "border-indigo-200 bg-indigo-50/60"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              {liveMyMentor.isBestMentor ? (
                <Crown className="h-5 w-5 text-amber-600 shrink-0" />
              ) : isMentor ? (
                <Award className="h-5 w-5 text-violet-600 shrink-0" />
              ) : (
                <HelpCircle className="h-5 w-5 text-indigo-600 shrink-0" />
              )}
              <div className="text-xs sm:text-sm">
                {liveMyMentor.isBestMentor ? (
                  <p className="font-bold text-amber-950">
                    ยินดีด้วย! คุณครองตำแหน่ง The Best Mentor ของกลุ่ม (คำแนะนำยอดเยี่ยม{" "}
                    {liveMyMentor.bestAnswerCount} ครั้ง · ความคืบหน้า {myProgress}%)
                  </p>
                ) : isMentor ? (
                  <p className="font-bold text-violet-900">
                    คุณได้รับเครื่องหมาย Mentor แล้ว (ความคืบหน้า {myProgress}% ≥{" "}
                    {thresholdPercent}%) — ช่วยตอบคำแนะนำด้านล่างเพื่อลุ้นตำแหน่ง The Best Mentor!
                  </p>
                ) : (
                  <p className="font-semibold text-indigo-950">
                    ความคืบหน้าปัจจุบันของคุณคือ <strong>{myProgress}%</strong> (ต่ำกว่าเกณฑ์{" "}
                    {thresholdPercent}%) — คุณสามารถเปิดคำถามขอคำแนะนำจากเพื่อน Mentor ด้านล่างได้เลย
                  </p>
                )}
              </div>
            </div>
            <MentorBadge mentorInfo={liveMyMentor} size="sm" showBestCount />
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}
      </section>

      {/* Ask Research Advice Form (Students < threshold) */}
      {canAsk && askOpen && (
        <form
          onSubmit={handleCreateQuestion}
          className="rounded-2xl border-2 border-indigo-300 bg-white p-5 sm:p-6 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
              เปิดช่องทางขอคำแนะนำในการทำวิจัย
            </h2>
            <button
              type="button"
              onClick={() => setAskOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เลือก Mentor ที่ต้องการขอคำแนะนำ
              </label>
              <select
                value={targetMentorId}
                onChange={(e) => setTargetMentorId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">
                  เปิดกว้างให้ Mentor ทุกคนในกลุ่มช่วยตอบ ({visibleMentors.length} คน)
                </option>
                {visibleMentors.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.isBestMentor ? "🏆 " : "🎓 "}
                    {m.name} ({m.averageProgress}% · {m.researchArea})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                บทหรือหัวข้อที่ติดขัด
              </label>
              <select
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {MENTOR_CHAPTER_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              หัวข้อคำถาม *
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น วิธีออกแบบกรอบแนวคิดบทที่ 2 หรือแนวทางการเลือกเครื่องมือเก็บข้อมูลบทที่ 3"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดปัญหาหรือสิ่งที่ต้องการคำแนะนำ *
            </label>
            <textarea
              rows={4}
              required
              maxLength={4000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="อธิบายหัวข้อวิจัยของคุณ จุดที่กำลังติดขัด หรือสิ่งที่ลองทำไปแล้ว เพื่อให้ Mentor แนะนำได้ตรงจุด..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <p className="text-[11px] text-slate-500">
              เมื่อ Mentor ตอบกลับ คุณสามารถกดเลือก{" "}
              <strong>&ldquo;คำตอบที่เป็นประโยชน์สูงสุด&rdquo;</strong> เพื่อมอบคะแนนให้ Mentor ได้
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submittingAsk}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submittingAsk ? "กำลังส่งคำถาม..." : "ส่งคำขอคำแนะนำ"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Faculty/Admin Cohort Filter */}
      {!isStudent && (
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "MASTER", "DOCTORAL"] as const).map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setDegreeTab(deg)}
              className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                degreeTab === deg
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {deg === "ALL"
                ? "ทั้งหมด (ป.โท & ป.เอก)"
                : deg === "MASTER"
                ? "เฉพาะ ป.โท"
                : "เฉพาะ ป.เอก"}
            </button>
          ))}
        </div>
      )}

      {/* Mentor Directory & Best Mentor Leaderboard */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900">
            <Users className="h-4 w-4 text-violet-600" />
            ทำเนียบ Mentor พี่เลี้ยงวิจัย ({visibleMentors.length} คน)
          </h2>
          <span className="text-[11px] text-slate-500">
            เรียงตามตำแหน่ง The Best Mentor และจำนวนคำแนะนำที่เป็นประโยชน์สูงสุด
          </span>
        </div>

        {visibleMentors.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs sm:text-sm text-slate-500">
            ยังไม่มีนักศึกษาที่มีความคืบหน้าถึงเกณฑ์ <strong>≥ {thresholdPercent}%</strong> ในกลุ่มนี้
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleMentors.map((m) => (
              <div
                key={m.userId}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  m.isBestMentor
                    ? "border-amber-300 bg-amber-50/50 shadow-sm"
                    : "border-slate-200/80 bg-slate-50/50 hover:border-violet-300"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <MentorBadge
                      mentorInfo={{
                        isMentor: m.isMentor,
                        isBestMentor: m.isBestMentor,
                        bestAnswerCount: m.bestAnswerCount,
                        answerCount: m.answerCount,
                      }}
                      size="xs"
                    />
                    <span className="rounded-full bg-emerald-100 px-2 py-0 text-[11px] font-bold text-emerald-800 tabular-nums">
                      {m.averageProgress}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 pt-0.5">
                    <UserAvatar
                      name={m.name}
                      avatarUrl={m.avatarUrl}
                      role="STUDENT"
                      degreeLevel={m.degreeLevel}
                      size="sm"
                    />
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {m.name}
                      </p>
                      {!isStudent && (
                        <span
                          className={`rounded-full border px-1.5 py-0 text-[9px] font-bold shrink-0 ${
                            getDegreeMeta(m.degreeLevel).badgeClass
                          }`}
                        >
                          {getDegreeMeta(m.degreeLevel).short}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-indigo-700 font-medium truncate">
                    {m.researchArea}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {m.titleTh}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    <span className="font-semibold text-amber-700">
                      ★ ยอดเยี่ยม {m.bestAnswerCount}
                    </span>
                    {" · "}ตอบแล้ว {m.answerCount}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/students/${m.thesisId}`}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                    >
                      ดูงาน
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    {canAsk && (
                      <button
                        type="button"
                        onClick={() => openAskForMentor(m.userId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                      >
                        ขอคำแนะนำ
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Research Q&A Board */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            กระดานขอคำแนะนำการวิจัย ({visibleQuestions.length})
          </h2>

          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
            {(
              [
                { key: "ALL", label: "ทั้งหมด" },
                { key: "OPEN", label: "รอคำแนะนำ" },
                { key: "RESOLVED", label: "มีคำตอบยอดเยี่ยมแล้ว" },
                ...(isStudent
                  ? [
                      {
                        key: "MINE" as const,
                        label: isMentor ? "ถึงฉัน / ที่ฉันตอบ" : "คำถามของฉัน",
                      },
                    ]
                  : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  filterTab === tab.key
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleQuestions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center space-y-2">
            <HelpCircle className="mx-auto h-8 w-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">
              ยังไม่มีคำถามขอคำแนะนำในหมวดนี้
            </p>
            {canAsk && (
              <button
                type="button"
                onClick={() => setAskOpen(true)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                เริ่มตั้งคำถามขอคำแนะนำแรก
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {visibleQuestions.map((q) => {
              const canPickBest = q.askerId === user.id || isAdmin;
              const canDeleteQ = q.askerId === user.id || isAdmin;
              const canAnswerThis =
                isMentor &&
                q.askerId !== user.id &&
                q.degreeLevel === (user.degreeLevel || "MASTER");

              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4"
                >
                  {/* Question Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                            q.status === "RESOLVED"
                              ? "border-amber-300 bg-amber-50 text-amber-800"
                              : "border-sky-200 bg-sky-50 text-sky-800"
                          }`}
                        >
                          {q.status === "RESOLVED"
                            ? "★ ได้รับคำแนะนำยอดเยี่ยมแล้ว"
                            : "เปิดรับคำแนะนำจาก Mentor"}
                        </span>
                        <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          {getMentorChapterLabel(q.chapter)}
                        </span>
                        {!isStudent && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              getDegreeMeta(q.degreeLevel).badgeClass
                            }`}
                          >
                            {getDegreeMeta(q.degreeLevel).short}
                          </span>
                        )}
                        {q.targetMentor && (
                          <span className="rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-[10px] font-semibold text-violet-800">
                            ถึง Mentor: {q.targetMentor.name}
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900">
                        {q.title}
                      </h3>

                      <p className="text-xs text-slate-500">
                        โดย{" "}
                        <strong className="text-slate-700">
                          {q.asker.name}
                        </strong>{" "}
                        (ความคืบหน้า {q.asker.averageProgress}%) ·{" "}
                        {formatThaiDateTime(q.createdAt)}
                      </p>
                    </div>

                    {canDeleteQ && (
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        title="ลบคำถามนี้"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <p className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {q.content}
                  </p>

                  {/* Mentor Answers List */}
                  <div className="space-y-2.5 pl-1 sm:pl-4 border-l-2 border-indigo-100">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-600">
                        คำแนะนำจาก Mentor ({q.answers.length})
                      </p>
                      {canAnswerThis && answeringQuestionId !== q.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnsweringQuestionId(q.id);
                            setAnswerDraft("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                        >
                          <Award className="h-3.5 w-3.5" />
                          ตอบให้คำแนะนำในฐานะ Mentor
                        </button>
                      )}
                    </div>

                    {q.answers.length === 0 ? (
                      <p className="text-xs text-slate-400 py-1">
                        ยังไม่มีคำแนะนำจาก Mentor ในขณะนี้
                      </p>
                    ) : (
                      q.answers.map((ans) => {
                        const canDeleteAns =
                          ans.mentorId === user.id || isAdmin;
                        return (
                          <div
                            key={ans.id}
                            className={`rounded-xl border p-3.5 space-y-2 ${
                              ans.isBest
                                ? "border-amber-300 bg-amber-50/60 ring-1 ring-amber-200"
                                : "border-slate-200/80 bg-white"
                            }`}
                          >
                            {ans.isBest && (
                              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                                <Crown className="h-3.5 w-3.5" />
                                คำตอบที่เป็นประโยชน์สูงสุด (Best Advice)
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900">
                                  {ans.mentor.name}
                                </span>
                                <MentorBadge
                                  mentorInfo={{
                                    isMentor: ans.mentor.isMentor,
                                    isBestMentor: ans.mentor.isBestMentor,
                                    bestAnswerCount: ans.mentor.bestAnswerCount,
                                    answerCount: 1,
                                  }}
                                  size="xs"
                                />
                                <span className="text-[11px] text-slate-400">
                                  · {formatThaiDateTime(ans.createdAt)}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {canPickBest && (
                                  <button
                                    type="button"
                                    disabled={markingBestId === ans.id}
                                    onClick={() =>
                                      handleMarkBestAnswer(
                                        q.id,
                                        ans.isBest ? null : ans.id
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                                      ans.isBest
                                        ? "border-amber-300 bg-white text-amber-800 hover:bg-amber-50"
                                        : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                                    }`}
                                  >
                                    <Star
                                      className={`h-3 w-3 ${
                                        ans.isBest ? "fill-amber-500 text-amber-500" : ""
                                      }`}
                                    />
                                    {ans.isBest
                                      ? "ยกเลิกคำตอบยอดเยี่ยม"
                                      : "เลือกเป็นประโยชน์สูงสุด"}
                                  </button>
                                )}
                                {canDeleteAns && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteAnswer(q.id, ans.id)
                                    }
                                    title="ลบคำแนะนำนี้"
                                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                              {ans.content}
                            </p>
                          </div>
                        );
                      })
                    )}

                    {/* Inline Mentor Reply Form */}
                    {canAnswerThis && answeringQuestionId === q.id && (
                      <form
                        onSubmit={(e) => handleSubmitAnswer(e, q.id)}
                        className="rounded-xl border border-violet-200 bg-violet-50/40 p-3 space-y-2.5"
                      >
                        <label className="block text-xs font-bold text-violet-900">
                          เขียนคำแนะนำจากประสบการณ์วิจัยของคุณ (ในฐานะ Mentor)
                        </label>
                        <textarea
                          rows={3}
                          required
                          maxLength={4000}
                          value={answerDraft}
                          onChange={(e) => setAnswerDraft(e.target.value)}
                          placeholder="แบ่งปันแนวทาง เอกสารอ้างอิง หรือเทคนิคที่ช่วยให้ผ่านขั้นตอนนี้ไปได้..."
                          className="w-full rounded-xl border border-violet-300 bg-white p-2.5 text-sm focus:border-violet-500 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setAnsweringQuestionId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            disabled={submittingAnswer}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {submittingAnswer ? "กำลังส่ง..." : "ส่งคำแนะนำ"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
