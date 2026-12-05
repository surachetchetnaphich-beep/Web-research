"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  EyeOff,
  Lock,
  MessageSquareWarning,
  Send,
  ShieldCheck,
  Star,
  Trash2,
} from "lucide-react";
import type {
  AuthUser,
  FeedbackCategory,
  FeedbackEntryItem,
  FeedbackStatus,
} from "@/types/thesis";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUS_META,
  ISSUE_CATEGORY_KEYS,
} from "@/lib/feedback-utils";
import { formatThaiDateTime, getDegreeMeta } from "@/lib/thesis-utils";
import { getRoleLabel } from "@/lib/auth-client";

interface FeedbackClientProps {
  user: AuthUser;
  initialEntries: FeedbackEntryItem[];
}

const STAR_LABELS: Record<number, string> = {
  1: "ควรปรับปรุงอย่างยิ่ง",
  2: "ควรปรับปรุง",
  3: "ปานกลาง",
  4: "ดี",
  5: "ดีมาก",
};

function StarPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
      <span className="text-xs sm:text-sm font-semibold text-slate-800">
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            title={`${n} ดาว — ${STAR_LABELS[n]}`}
            className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
          >
            <Star
              className={`h-6 w-6 ${
                n <= value
                  ? "fill-amber-400 text-amber-400"
                  : "text-slate-300 hover:text-amber-300"
              }`}
            />
          </button>
        ))}
        <span className="ml-1.5 min-w-[90px] text-right text-xs font-semibold text-amber-700">
          {value > 0 ? `${value}/5 (${STAR_LABELS[value]})` : "เลือกดาว"}
        </span>
      </div>
    </div>
  );
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export default function FeedbackClient({
  user,
  initialEntries,
}: FeedbackClientProps) {
  const isAdmin = user.role === "ADMIN";
  const [entries, setEntries] = useState<FeedbackEntryItem[]>(initialEntries);

  // User submission tabs
  const [activeTab, setActiveTab] = useState<"EVALUATION" | "ISSUE">("ISSUE");

  // Evaluation form state
  const [ratingUsability, setRatingUsability] = useState(5);
  const [ratingTracking, setRatingTracking] = useState(5);
  const [ratingOverall, setRatingOverall] = useState(5);
  const [evalMessage, setEvalMessage] = useState("");
  const [evalAnonymous, setEvalAnonymous] = useState(true);

  // Issue / Complaint form state
  const [issueCategory, setIssueCategory] =
    useState<FeedbackCategory>("RESEARCH");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueMessage, setIssueMessage] = useState("");
  const [issueAnonymous, setIssueAnonymous] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Admin filters & inline reply state
  const [adminTypeFilter, setAdminTypeFilter] = useState<
    "ALL" | "ISSUE" | "EVALUATION"
  >("ALL");
  const [adminStatusFilter, setAdminStatusFilter] = useState<
    "ALL" | FeedbackStatus
  >("ALL");
  const [adminDegreeFilter, setAdminDegreeFilter] = useState<
    "ALL" | "MASTER" | "DOCTORAL"
  >("ALL");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function handleSubmitEvaluation(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "EVALUATION",
          ratingUsability,
          ratingTracking,
          ratingOverall,
          message: evalMessage,
          isAnonymous: evalAnonymous,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "ไม่สามารถส่งแบบประเมินได้");
        return;
      }
      if (!evalAnonymous || isAdmin) {
        setEntries((prev) => [data.entry, ...prev]);
      }
      setEvalMessage("");
      setSuccessMsg(
        evalAnonymous
          ? "ขอบคุณสำหรับแบบประเมิน! บันทึกผลแบบไม่ระบุตัวตนส่งถึงผู้ดูแลระบบเรียบร้อยแล้ว"
          : "ขอบคุณสำหรับแบบประเมิน! ส่งข้อมูลถึงผู้ดูแลระบบเรียบร้อยแล้ว"
      );
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitIssue(e: FormEvent) {
    e.preventDefault();
    if (!issueTitle.trim() || !issueMessage.trim()) return;
    setSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "ISSUE",
          category: issueCategory,
          title: issueTitle,
          message: issueMessage,
          isAnonymous: issueAnonymous,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "ไม่สามารถส่งเรื่องได้");
        return;
      }
      if (!issueAnonymous || isAdmin) {
        setEntries((prev) => [data.entry, ...prev]);
      }
      setIssueTitle("");
      setIssueMessage("");
      setSuccessMsg(
        issueAnonymous
          ? "ส่งเรื่องแจ้งปัญหา/ข้อร้องเรียนแบบไม่ระบุตัวตนถึงผู้ดูแลระบบ (Admin) เรียบร้อยแล้ว ข้อมูลของคุณจะถูกเก็บเป็นความลับ"
          : "ส่งเรื่องแจ้งปัญหา/ข้อร้องเรียนถึงผู้ดูแลระบบ (Admin) เรียบร้อยแล้ว คุณสามารถติดตามสถานะและคำตอบกลับได้ด้านล่าง"
      );
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminUpdate(
    id: string,
    payload: { status?: FeedbackStatus; adminReply?: string }
  ) {
    setSavingId(id);
    try {
      const res = await fetch(`/api/feedback/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.entry) {
        setEntries((prev) =>
          prev.map((item) => (item.id === id ? data.entry : item))
        );
      }
    } finally {
      setSavingId(null);
    }
  }

  async function handleAdminDelete(id: string) {
    if (!window.confirm("ยืนยันการลบรายการนี้ออกจากระบบ?")) return;
    const res = await fetch(`/api/feedback/${id}`, { method: "DELETE" });
    if (res.ok) {
      setEntries((prev) => prev.filter((item) => item.id !== id));
    }
  }

  // Admin analytics calculations
  const analytics = useMemo(() => {
    const evals = entries.filter((e) => e.type === "EVALUATION");
    const issues = entries.filter((e) => e.type === "ISSUE");
    const avg = (nums: number[]) =>
      nums.length > 0
        ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)
        : "-";

    const usabilityVals = evals
      .map((e) => e.ratingUsability)
      .filter((v): v is number => typeof v === "number");
    const trackingVals = evals
      .map((e) => e.ratingTracking)
      .filter((v): v is number => typeof v === "number");
    const overallVals = evals
      .map((e) => e.ratingOverall)
      .filter((v): v is number => typeof v === "number");

    const starDist = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: overallVals.filter((v) => v === star).length,
      pct:
        overallVals.length > 0
          ? Math.round(
              (overallVals.filter((v) => v === star).length /
                overallVals.length) *
                100
            )
          : 0,
    }));

    return {
      evalCount: evals.length,
      issueCount: issues.length,
      openCount: issues.filter((i) => i.status === "OPEN").length,
      inProgressCount: issues.filter((i) => i.status === "IN_PROGRESS").length,
      resolvedCount: issues.filter((i) => i.status === "RESOLVED").length,
      avgUsability: avg(usabilityVals),
      avgTracking: avg(trackingVals),
      avgOverall: avg(overallVals),
      starDist,
    };
  }, [entries]);

  const filteredAdminEntries = useMemo(() => {
    return entries.filter((e) => {
      if (adminTypeFilter !== "ALL" && e.type !== adminTypeFilter) return false;
      if (adminStatusFilter !== "ALL" && e.status !== adminStatusFilter)
        return false;
      if (adminDegreeFilter !== "ALL" && e.degreeLevel !== adminDegreeFilter)
        return false;
      return true;
    });
  }, [entries, adminTypeFilter, adminStatusFilter, adminDegreeFilter]);

  function handleExportCsv() {
    const headers = [
      "วันที่ส่ง",
      "ประเภท",
      "หมวดหมู่",
      "ผู้ส่ง",
      "ระดับหลักสูตร",
      "หัวข้อ",
      "รายละเอียด",
      "ดาว: ความสะดวก",
      "ดาว: ช่วยติดตามงาน",
      "ดาว: ภาพรวม",
      "สถานะ",
      "การตอบกลับ Admin",
    ];
    const rows = entries.map((e) => [
      formatThaiDateTime(e.createdAt),
      e.type === "EVALUATION" ? "ประเมินระบบ" : "แจ้งปัญหา/ร้องเรียน",
      FEEDBACK_CATEGORIES[e.category]?.short || e.category,
      e.isAnonymous
        ? "ไม่ระบุตัวตน (Anonymous)"
        : `${e.author?.name || "-"} (${e.author?.studentCode || e.author?.email || "-"})`,
      e.degreeLevel ? getDegreeMeta(e.degreeLevel).short : "-",
      e.title,
      e.message,
      e.ratingUsability ?? "",
      e.ratingTracking ?? "",
      e.ratingOverall ?? "",
      FEEDBACK_STATUS_META[e.status]?.label || e.status,
      e.adminReply || "",
    ]);

    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thesistrack-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับไปหน้าภาพรวมกลุ่มวิจัย
          </Link>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">
            {isAdmin
              ? "ศูนย์รับฟังผลประเมินระบบ & ข้อร้องเรียนวิจัย (Admin)"
              : "ประเมินระบบ & แจ้งปัญหาการทำวิจัย / ข้อร้องเรียน"}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            {isAdmin
              ? "ผลประเมินความพึงพอใจและข้อร้องเรียนทั้งหมดถูกเก็บเป็นความลับและแสดงเฉพาะผู้ดูแลระบบ (Admin) เท่านั้น"
              : "ช่องทางปลอดภัยสำหรับประเมินระบบและสะท้อนปัญหาที่พบระหว่างทำวิจัย ส่งตรงถึงผู้ดูแลระบบ (Admin) เท่านั้น"}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Download className="h-4 w-4" />
            ส่งออกรายงาน Excel (.csv)
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* ADMIN ANALYTICS & CONFIDENTIAL INBOX                              */}
      {/* ================================================================= */}
      {isAdmin ? (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  สรุปผลประเมินระบบ ({analytics.evalCount} ครั้ง)
                </h2>
                <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-0.5 text-sm font-extrabold text-amber-800 tabular-nums">
                  เฉลี่ยรวม {analytics.avgOverall} / 5.00
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <p className="text-[11px] text-slate-500">ความสะดวกใช้งาน</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                    {analytics.avgUsability}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <p className="text-[11px] text-slate-500">ช่วยติดตามงาน</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                    {analytics.avgTracking}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3">
                  <p className="text-[11px] text-amber-800">ความพึงพอใจรวม</p>
                  <p className="mt-1 text-lg font-extrabold text-amber-900 tabular-nums">
                    {analytics.avgOverall}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                {analytics.starDist.map((row) => (
                  <div
                    key={row.star}
                    className="flex items-center gap-2 text-xs"
                  >
                    <span className="w-12 font-semibold text-slate-600 tabular-nums">
                      {row.star} ดาว
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="w-16 text-right text-[11px] text-slate-500 tabular-nums">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MessageSquareWarning className="h-4 w-4 text-rose-600" />
                  กล่องรับแจ้งปัญหาวิจัย & ข้อร้องเรียน ({analytics.issueCount})
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  เรื่องที่นักศึกษาและอาจารย์แจ้งเข้ามาเพื่อปรับปรุงหรือขอความช่วยเหลือ
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-[11px] font-semibold text-amber-800">
                    รอรับเรื่อง
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-900 tabular-nums">
                    {analytics.openCount}
                  </p>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                  <p className="text-[11px] font-semibold text-sky-800">
                    กำลังดูแล
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-sky-900 tabular-nums">
                    {analytics.inProgressCount}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-semibold text-emerald-800">
                    เรียบร้อย
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-900 tabular-nums">
                    {analytics.resolvedCount}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5 text-[11px] text-indigo-900 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
                <span>
                  ข้อมูลหน้านี้เป็นความลับเฉพาะ <strong>Admin</strong> เท่านั้น
                  รายการที่ผู้ส่งเลือก <em>ไม่ระบุตัวตน</em> จะไม่เก็บข้อมูลชื่อผู้ส่งในฐานข้อมูล
                </span>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              {(
                [
                  { k: "ALL", l: `ทั้งหมด (${entries.length})` },
                  { k: "ISSUE", l: `ปัญหา/ร้องเรียน (${analytics.issueCount})` },
                  { k: "EVALUATION", l: `ประเมินระบบ (${analytics.evalCount})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setAdminTypeFilter(t.k)}
                  className={`rounded-xl px-3 py-1.5 transition-colors ${
                    adminTypeFilter === t.k
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.l}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={adminStatusFilter}
                onChange={(e) =>
                  setAdminStatusFilter(
                    e.target.value as "ALL" | FeedbackStatus
                  )
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700"
              >
                <option value="ALL">ทุกสถานะ</option>
                <option value="OPEN">รอรับเรื่อง</option>
                <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                <option value="RESOLVED">ดำเนินการแล้ว</option>
              </select>

              <select
                value={adminDegreeFilter}
                onChange={(e) =>
                  setAdminDegreeFilter(
                    e.target.value as "ALL" | "MASTER" | "DOCTORAL"
                  )
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700"
              >
                <option value="ALL">ทุกระดับหลักสูตร</option>
                <option value="MASTER">เฉพาะ ป.โท</option>
                <option value="DOCTORAL">เฉพาะ ป.เอก</option>
              </select>
            </div>
          </div>

          {/* Entries List */}
          {filteredAdminEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              ยังไม่มีรายการผลประเมินหรือข้อร้องเรียนตามเงื่อนไขที่เลือก
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredAdminEntries.map((item) => {
                const cat =
                  FEEDBACK_CATEGORIES[item.category] ||
                  FEEDBACK_CATEGORIES.GENERAL;
                const st =
                  FEEDBACK_STATUS_META[item.status] ||
                  FEEDBACK_STATUS_META.OPEN;
                const draft =
                  replyDrafts[item.id] !== undefined
                    ? replyDrafts[item.id]
                    : item.adminReply || "";

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${cat.badgeClass}`}
                          >
                            {cat.label}
                          </span>
                          {item.type === "ISSUE" && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`}
                              />
                              {st.label}
                            </span>
                          )}
                          {item.degreeLevel && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                getDegreeMeta(item.degreeLevel).badgeClass
                              }`}
                            >
                              {getDegreeMeta(item.degreeLevel).short}
                            </span>
                          )}
                          {item.isAnonymous ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              <EyeOff className="h-3 w-3" />
                              ไม่ระบุตัวตน (Anonymous)
                            </span>
                          ) : (
                            item.author && (
                              <span className="text-xs font-semibold text-slate-700">
                                โดย {item.author.name} (
                                {getRoleLabel(
                                  item.author.role,
                                  item.degreeLevel
                                )}
                                {item.author.studentCode
                                  ? ` · ${item.author.studentCode}`
                                  : ""}
                                )
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          ส่งเมื่อ {formatThaiDateTime(item.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {item.type === "ISSUE" && (
                          <select
                            value={item.status}
                            disabled={savingId === item.id}
                            onChange={(e) =>
                              handleAdminUpdate(item.id, {
                                status: e.target.value as FeedbackStatus,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          >
                            <option value="OPEN">รอรับเรื่อง</option>
                            <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                            <option value="RESOLVED">ดำเนินการแล้ว</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAdminDelete(item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="ลบรายการนี้"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {item.type === "EVALUATION" && (
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 font-semibold text-amber-900">
                          ความสะดวก: {item.ratingUsability}/5 ★
                        </span>
                        <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 font-semibold text-amber-900">
                          ช่วยติดตามงาน: {item.ratingTracking}/5 ★
                        </span>
                        <span className="rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1 font-bold text-amber-950">
                          ภาพรวม: {item.ratingOverall}/5 ★
                        </span>
                      </div>
                    )}

                    {item.type === "ISSUE" && (
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {item.title}
                      </h3>
                    )}

                    {item.message && (
                      <p className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {item.message}
                      </p>
                    )}

                    {/* Admin Reply / Resolution Note */}
                    {item.type === "ISSUE" && (
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <label className="block text-xs font-semibold text-slate-700">
                          {item.isAnonymous
                            ? "บันทึกการดำเนินการภายใน (สำหรับ Admin — ผู้ส่งไม่ระบุตัวตนจึงไม่เห็นข้อความนี้)"
                            : "ข้อความตอบกลับผู้ส่ง (นักศึกษาจะเห็นคำตอบนี้ในหน้าประวัติเรื่องที่ส่ง)"}
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={draft}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="พิมพ์แนวทางช่วยเหลือหรือผลการดำเนินการ..."
                            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingId === item.id}
                            onClick={() =>
                              handleAdminUpdate(item.id, { adminReply: draft })
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {savingId === item.id
                              ? "กำลังบันทึก..."
                              : "บันทึกคำตอบ"}
                          </button>
                        </div>
                        {item.repliedAt && (
                          <p className="text-[10px] text-slate-400">
                            บันทึกล่าสุดเมื่อ {formatThaiDateTime(item.repliedAt)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ================================================================= */
        /* STUDENT / FACULTY SUBMISSION & PERSONAL TRACKING VIEW             */
        /* ================================================================= */
        <div className="space-y-6">
          {/* Confidentiality Assurance Banner */}
          <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-4 flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Lock className="h-4 w-4" />
            </div>
            <div className="space-y-0.5 text-xs sm:text-sm text-indigo-950">
              <p className="font-bold">
                ช่องทางปลอดภัยและเป็นความลับ (ส่งตรงถึง Admin เท่านั้น)
              </p>
              <p className="text-xs text-indigo-900/80 leading-relaxed">
                ข้อมูลประเมินและข้อร้องเรียนจะมองเห็นได้เฉพาะ <strong>ผู้ดูแลระบบ (Admin)</strong> เท่านั้น
                ไม่แสดงให้เพื่อนนักศึกษาหรืออาจารย์ท่านอื่นเห็น และคุณสามารถเลือกเปิดโหมด{" "}
                <strong>ไม่ระบุตัวตน (Anonymous)</strong> ได้ตลอดเวลา
              </p>
            </div>
          </div>

          {/* 2-Tab Switcher */}
          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => {
                setActiveTab("ISSUE");
                setSuccessMsg("");
                setErrorMsg("");
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                activeTab === "ISSUE"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <MessageSquareWarning className="h-4 w-4" />
              แจ้งปัญหาการทำวิจัย / ข้อร้องเรียน
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("EVALUATION");
                setSuccessMsg("");
                setErrorMsg("");
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                activeTab === "EVALUATION"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Star className="h-4 w-4" />
              ประเมินความพึงพอใจระบบ (1–5 ดาว)
            </button>
          </div>

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* TAB A: RESEARCH ISSUE / COMPLAINT FORM */}
          {activeTab === "ISSUE" && (
            <form
              onSubmit={handleSubmitIssue}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-5"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  แจ้งปัญหาที่พบระหว่างทำงานวิจัย หรือส่งข้อร้องเรียน
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  บอกเล่าอุปสรรคในการทำวิจัย ปัญหาด้านข้อมูล/เครื่องมือ การประสานงาน หรือข้อเสนอแนะที่ต้องการความช่วยเหลือ
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  เลือกหมวดหมู่เรื่องที่แจ้ง *
                </label>
                <div className="flex flex-wrap gap-2">
                  {ISSUE_CATEGORY_KEYS.map((key) => {
                    const meta = FEEDBACK_CATEGORIES[key];
                    const selected = issueCategory === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setIssueCategory(key)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                          selected
                            ? meta.badgeClass +
                              " ring-2 ring-offset-1 ring-indigo-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  หัวข้อเรื่อง *
                </label>
                <input
                  type="text"
                  required
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  placeholder="เช่น ขอคำแนะนำเรื่องการขอรับรองจริยธรรมการวิจัย (IRB) หรือ อุปสรรคในการเก็บข้อมูล"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รายละเอียดปัญหา / สิ่งที่ต้องการให้ช่วยเหลือ *
                </label>
                <textarea
                  rows={5}
                  required
                  value={issueMessage}
                  onChange={(e) => setIssueMessage(e.target.value)}
                  placeholder="อธิบายรายละเอียดสถานการณ์ อุปสรรค หรือสิ่งที่อยากให้ผู้ดูแลระบบ/หลักสูตรช่วยแก้ไข..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Anonymous Toggle */}
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 cursor-pointer hover:border-indigo-300 transition-colors">
                <input
                  type="checkbox"
                  checked={issueAnonymous}
                  onChange={(e) => setIssueAnonymous(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800">
                    <EyeOff className="h-4 w-4 text-slate-600" />
                    ส่งแบบไม่ระบุตัวตน (Anonymous)
                  </span>
                  <p className="text-xs text-slate-500">
                    {issueAnonymous
                      ? "ระบบจะไม่บันทึกชื่อ อีเมล หรือรหัสนักศึกษาของคุณลงฐานข้อมูลเลย (ไม่สามารถติดตามสถานะตอบกลับรายบุคคลได้)"
                      : "หากไม่ติ๊ก ชื่อของคุณจะแสดงเฉพาะต่อ Admin เพื่อใช้ติดตามแก้ไขและตอบกลับให้คุณเห็นสถานะด้านล่าง"}
                  </p>
                </div>
              </label>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={
                    submitting || !issueTitle.trim() || !issueMessage.trim()
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "กำลังส่งเรื่อง..." : "ส่งเรื่องถึงผู้ดูแลระบบ"}
                </button>
              </div>
            </form>
          )}

          {/* TAB B: SYSTEM EVALUATION FORM (1-5 STARS) */}
          {activeTab === "EVALUATION" && (
            <form
              onSubmit={handleSubmitEvaluation}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-5"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  แบบประเมินความพึงพอใจการใช้งานระบบ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ความคิดเห็นของคุณจะถูกนำไปปรับปรุงระบบติดตามวิทยานิพนธ์ให้ดียิ่งขึ้น
                </p>
              </div>

              <div className="space-y-3">
                <StarPicker
                  label="1. ความสะดวกและเข้าใจง่ายในการใช้งานระบบ"
                  value={ratingUsability}
                  onChange={setRatingUsability}
                />
                <StarPicker
                  label="2. ประโยชน์ในการช่วยติดตามความคืบหน้าวิทยานิพนธ์"
                  value={ratingTracking}
                  onChange={setRatingTracking}
                />
                <StarPicker
                  label="3. ความพึงพอใจโดยรวมต่อระบบทั้งหมด"
                  value={ratingOverall}
                  onChange={setRatingOverall}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ข้อเสนอแนะเพิ่มเติม / ฟีเจอร์ที่อยากให้ปรับปรุง (ไม่บังคับ)
                </label>
                <textarea
                  rows={4}
                  value={evalMessage}
                  onChange={(e) => setEvalMessage(e.target.value)}
                  placeholder="พิมพ์ความประทับใจ หรือสิ่งที่อยากให้พัฒนาเพิ่มเติม..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 cursor-pointer hover:border-indigo-300 transition-colors">
                <input
                  type="checkbox"
                  checked={evalAnonymous}
                  onChange={(e) => setEvalAnonymous(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800">
                    <EyeOff className="h-4 w-4 text-slate-600" />
                    ส่งแบบประเมินโดยไม่ระบุตัวตน (Anonymous)
                  </span>
                  <p className="text-xs text-slate-500">
                    แนะนำให้เปิดไว้เพื่อให้ประเมินได้อย่างอิสระ (ระบบเก็บเฉพาะคะแนนดาว ข้อเสนอแนะ และระดับหลักสูตรโดยไม่บันทึกชื่อ)
                  </p>
                </div>
              </label>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-600 disabled:opacity-50 transition-colors"
                >
                  <Star className="h-4 w-4" />
                  {submitting ? "กำลังส่งผลประเมิน..." : "ส่งแบบประเมินระบบ"}
                </button>
              </div>
            </form>
          )}

          {/* My Submitted Non-Anonymous History */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                ประวัติเรื่องที่ฉันส่งแบบระบุตัวตน ({entries.length})
              </h2>
              <p className="text-xs text-slate-500">
                ติดตามสถานะการดำเนินการและอ่านข้อความตอบกลับจากผู้ดูแลระบบ (รายการที่ส่งแบบไม่ระบุตัวตนจะไม่ปรากฏในประวัติส่วนตัวเพื่อความปลอดภัยสูงสุด)
              </p>
            </div>

            {entries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการส่งเรื่องแบบระบุตัวตน
              </p>
            ) : (
              <div className="space-y-3">
                {entries.map((item) => {
                  const cat =
                    FEEDBACK_CATEGORIES[item.category] ||
                    FEEDBACK_CATEGORIES.GENERAL;
                  const st =
                    FEEDBACK_STATUS_META[item.status] ||
                    FEEDBACK_STATUS_META.OPEN;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${cat.badgeClass}`}
                          >
                            {cat.short}
                          </span>
                          {item.type === "ISSUE" && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`}
                              />
                              {st.label}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatThaiDateTime(item.createdAt)}
                        </span>
                      </div>

                      {item.type === "EVALUATION" ? (
                        <p className="text-xs font-semibold text-amber-800">
                          คะแนนประเมิน: ความสะดวก {item.ratingUsability}/5 · ติดตามงาน{" "}
                          {item.ratingTracking}/5 · ภาพรวม {item.ratingOverall}/5 ★
                        </p>
                      ) : (
                        <p className="text-sm font-bold text-slate-900">
                          {item.title}
                        </p>
                      )}

                      {item.message && (
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {item.message}
                        </p>
                      )}

                      {item.adminReply && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
                          <p className="text-[11px] font-bold text-emerald-900">
                            การตอบกลับจากผู้ดูแลระบบ (Admin):
                          </p>
                          <p className="text-xs sm:text-sm text-emerald-950 whitespace-pre-line">
                            {item.adminReply}
                          </p>
                          {item.repliedAt && (
                            <p className="text-[10px] text-emerald-700/80">
                              ตอบกลับเมื่อ {formatThaiDateTime(item.repliedAt)}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
