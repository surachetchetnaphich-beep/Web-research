"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Download,
  Loader2,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { SiteBranding, ThesisItem } from "@/types/thesis";
import {
  countCompletedMilestones,
  formatAdvisorNames,
  formatThaiDateTime,
  getCoAdvisors,
  getDaysSince,
  getDegreeMeta,
  getMainAdvisors,
  getMilestonesForDegree,
  getStatusMeta,
  isInactiveStudent,
} from "@/lib/thesis-utils";
import { downloadThesesCsv } from "@/lib/export-utils";

interface ReportPrintClientProps {
  branding: SiteBranding;
  theses: ThesisItem[];
  degreeFilter?: string;
  generatedAt: string;
  generatedBy: string;
  aiAvailable?: boolean;
}

export default function ReportPrintClient({
  branding,
  theses,
  degreeFilter,
  generatedAt,
  generatedBy,
  aiAvailable = false,
}: ReportPrintClientProps) {
  const [execSummary, setExecSummary] = useState("");
  const [includeInPrint, setIncludeInPrint] = useState(true);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState("");

  async function handleGenerateExecutiveSummary() {
    if (generatingSummary || theses.length === 0) return;
    setGeneratingSummary(true);
    setSummaryError("");
    try {
      const res = await fetch("/api/ai/report-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          degreeFilter:
            degreeFilter === "MASTER" || degreeFilter === "DOCTORAL"
              ? degreeFilter
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSummaryError(data.error || "ไม่สามารถร่างบทสรุปผู้บริหารได้");
        return;
      }
      setExecSummary(String(data.summary || "").trim());
      setIncludeInPrint(true);
    } catch {
      setSummaryError("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ AI");
    } finally {
      setGeneratingSummary(false);
    }
  }
  const avgGroup =
    theses.length > 0
      ? Math.round(
          theses.reduce((acc, t) => acc + t.averageProgress, 0) / theses.length
        )
      : 0;
  const inactiveCount = theses.filter((t) =>
    isInactiveStudent(t.lastAdvisorUpdate, t.status)
  ).length;

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 print:bg-white print:p-0">
      {/* Action Toolbar (Hidden when printing) */}
      <div className="mx-auto max-w-6xl mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้า Dashboard
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {aiAvailable && theses.length > 0 && (
            <button
              type="button"
              disabled={generatingSummary}
              onClick={handleGenerateExecutiveSummary}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs sm:text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50 transition-colors"
            >
              {generatingSummary ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังร่างบทสรุป...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {execSummary
                    ? "ร่างบทสรุปผู้บริหารใหม่"
                    : "ให้ AI ร่างบทสรุปผู้บริหาร"}
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              downloadThesesCsv(
                theses,
                branding.milestoneDefinitions,
                branding.doctoralMilestoneDefinitions
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <Download className="h-4 w-4" />
            ดาวน์โหลด Excel (.csv)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            พิมพ์รายงาน / บันทึกเป็น PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="print-paper-surface mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm print:shadow-none print:border-none print:p-4">
        {/* Report Header */}
        <header className="border-b-2 border-slate-800 pb-4 mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              รายงานสรุปความคืบหน้าวิทยานิพนธ์
              {degreeFilter === "MASTER"
                ? " (ระดับปริญญาโท)"
                : degreeFilter === "DOCTORAL"
                ? " (ระดับปริญญาเอก)"
                : "ระดับบัณฑิตศึกษา (ป.โท & ป.เอก)"}
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {branding.siteName}
              {branding.academicTerm ? ` · ${branding.academicTerm}` : ""}
            </p>
            <p className="text-xs text-slate-500">{branding.siteSubtitle}</p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5">
            <p>
              <strong>วันที่พิมพ์รายงาน:</strong> {formatThaiDateTime(generatedAt)}
            </p>
            <p>
              <strong>ผู้จัดทำรายงาน:</strong> {generatedBy}
            </p>
            <p>
              <strong>จำนวนนักศึกษา:</strong> {theses.length} คน ·{" "}
              <strong>เฉลี่ยกลุ่ม:</strong> {avgGroup}%
              {inactiveCount > 0 && (
                <span className="text-rose-700">
                  {" "}
                  · ไม่อัปเดต &gt;14 วัน: {inactiveCount} คน
                </span>
              )}
            </p>
          </div>
        </header>

        {summaryError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 print:hidden">
            {summaryError}
          </div>
        )}

        {/* Editable AI Executive Summary (Included in print when enabled) */}
        {execSummary && (
          <section
            className={`mb-6 rounded-xl border border-slate-300 bg-slate-50/70 p-4 space-y-2 break-inside-avoid print:bg-white print:border-slate-400 ${
              includeInPrint ? "" : "print:hidden opacity-60"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                บทสรุปผู้บริหารและข้อเสนอแนะเชิงบริหาร (Executive Summary)
              </h2>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeInPrint}
                    onChange={(e) => setIncludeInPrint(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  รวมในหน้าพิมพ์ PDF
                </label>
                <button
                  type="button"
                  disabled={generatingSummary}
                  onClick={handleGenerateExecutiveSummary}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  ร่างใหม่
                </button>
                <button
                  type="button"
                  onClick={() => setExecSummary("")}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" />
                  ลบ
                </button>
              </div>
            </div>

            {/* Editable on screen */}
            <textarea
              rows={6}
              value={execSummary}
              onChange={(e) => setExecSummary(e.target.value)}
              className="print:hidden w-full rounded-lg border border-slate-200 bg-white p-3 text-xs sm:text-sm text-slate-800 leading-relaxed focus:border-indigo-500 focus:outline-none"
            />
            {/* Crisp static text when printing to PDF */}
            <p className="hidden print:block text-xs text-slate-800 leading-relaxed whitespace-pre-line">
              {execSummary}
            </p>
          </section>
        )}

        {/* Summary Table */}
        {theses.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            ยังไม่มีข้อมูลนักศึกษาในระบบ
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-slate-400 bg-slate-100 text-slate-800 font-bold">
                  <th className="py-2.5 px-2 w-8 text-center">#</th>
                  <th className="py-2.5 px-2.5">นักศึกษา & หัวข้อวิทยานิพนธ์</th>
                  <th className="py-2.5 px-1.5 text-center w-10">บ.1</th>
                  <th className="py-2.5 px-1.5 text-center w-10">บ.2</th>
                  <th className="py-2.5 px-1.5 text-center w-10">บ.3</th>
                  <th className="py-2.5 px-1.5 text-center w-10">บ.4</th>
                  <th className="py-2.5 px-1.5 text-center w-10">บ.5</th>
                  <th className="py-2.5 px-2 text-center w-14">เฉลี่ย</th>
                  <th className="py-2.5 px-2 text-center w-16">เกณฑ์จบ</th>
                  <th className="py-2.5 px-1.5 text-center w-12">เข้าพบ</th>
                  <th className="py-2.5 px-2.5 w-36">วันนัดพบ / สถานะ</th>
                  <th className="py-2.5 px-2.5 w-52">สิ่งที่ต้องเตรียมครั้งต่อไป</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {theses.map((t, idx) => {
                  const statusLabel = getStatusMeta(t.status).label;
                  const defs = getMilestonesForDegree(
                    t.degreeLevel,
                    branding.milestoneDefinitions,
                    branding.doctoralMilestoneDefinitions
                  );
                  const doneMs = countCompletedMilestones(t, defs);
                  const degreeMeta = getDegreeMeta(t.degreeLevel);
                  const inactive = isInactiveStudent(t.lastAdvisorUpdate, t.status);
                  const days = getDaysSince(t.lastAdvisorUpdate);

                  return (
                    <tr key={t.id} className="align-top break-inside-avoid">
                      <td className="py-2.5 px-2 text-center font-medium text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <p className="font-bold text-slate-900">
                          [{degreeMeta.short}] {t.student.name}{" "}
                          {t.student.studentCode && (
                            <span className="font-normal text-slate-500">
                              ({t.student.studentCode})
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-slate-700 leading-snug">
                          {t.titleTh}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          {getMainAdvisors(t).length > 0
                            ? `หลัก: ${formatAdvisorNames(getMainAdvisors(t))}`
                            : ""}
                          {getMainAdvisors(t).length > 0 &&
                          getCoAdvisors(t).length > 0
                            ? " · "
                            : ""}
                          {getCoAdvisors(t).length > 0
                            ? `ร่วม: ${formatAdvisorNames(getCoAdvisors(t))}`
                            : ""}
                        </p>
                      </td>
                      <td className="py-2.5 px-1.5 text-center tabular-nums">
                        {t.chapter1}%
                      </td>
                      <td className="py-2.5 px-1.5 text-center tabular-nums">
                        {t.chapter2}%
                      </td>
                      <td className="py-2.5 px-1.5 text-center tabular-nums">
                        {t.chapter3}%
                      </td>
                      <td className="py-2.5 px-1.5 text-center tabular-nums">
                        {t.chapter4}%
                      </td>
                      <td className="py-2.5 px-1.5 text-center tabular-nums">
                        {t.chapter5}%
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold tabular-nums text-slate-900">
                        {t.averageProgress}%
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums font-medium">
                        {doneMs}/{defs.length}
                      </td>
                      <td className="py-2.5 px-1.5 text-center tabular-nums font-semibold text-slate-700">
                        {t._count?.meetingNotes ?? 0}
                      </td>
                      <td className="py-2.5 px-2.5 space-y-0.5">
                        <p className="font-semibold text-slate-800">{statusLabel}</p>
                        {t.nextMeetingAt && (
                          <p className="text-[10px] text-slate-600">
                            นัด (
                            {t.nextMeetingType === "ONLINE"
                              ? "Online"
                              : "In-Class"}
                            ): {formatThaiDateTime(t.nextMeetingAt)}
                          </p>
                        )}
                        <p
                          className={`text-[10px] ${
                            inactive
                              ? "font-bold text-rose-700"
                              : "text-slate-400"
                          }`}
                        >
                          อัปเดต: {formatThaiDateTime(t.lastAdvisorUpdate)}
                          {inactive ? ` (เงียบ ${days} วัน)` : ""}
                        </p>
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-700 leading-snug">
                        {t.nextAction || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
