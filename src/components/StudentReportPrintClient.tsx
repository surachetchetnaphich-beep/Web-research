"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Printer,
} from "lucide-react";
import type { SiteBranding, ThesisItem } from "@/types/thesis";
import {
  CHAPTER_LABELS,
  countCompletedMilestones,
  extractMilestoneState,
  formatAdvisorNames,
  formatThaiDate,
  formatThaiDateTime,
  getCoAdvisors,
  getDegreeMeta,
  getMainAdvisors,
  getMilestonesForDegree,
  getStatusMeta,
} from "@/lib/thesis-utils";
import { getRoleLabel } from "@/lib/auth-client";

interface StudentReportPrintClientProps {
  branding: SiteBranding;
  thesis: ThesisItem;
  generatedAt: string;
  isOwnerStudent: boolean;
}

export default function StudentReportPrintClient({
  branding,
  thesis,
  generatedAt,
  isOwnerStudent,
}: StudentReportPrintClientProps) {
  const [includeNotePad, setIncludeNotePad] = useState(true);

  const statusMeta = getStatusMeta(thesis.status);
  const degreeMeta = getDegreeMeta(thesis.degreeLevel);
  const milestoneDefs = getMilestonesForDegree(
    thesis.degreeLevel,
    branding.milestoneDefinitions,
    branding.doctoralMilestoneDefinitions
  );
  const milestoneState = extractMilestoneState(thesis);
  const doneMilestones = countCompletedMilestones(thesis, milestoneDefs);

  const meetingModeLabel =
    thesis.nextMeetingType === "ONLINE"
      ? "Online Meeting"
      : thesis.nextMeetingType === "IN_CLASS"
      ? "In-Class (พบในห้องเรียน)"
      : "ยังไม่ระบุ";

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 print:bg-white print:p-0">
      {/* Top Action Bar (Hidden when printing) */}
      <div className="mx-auto max-w-4xl mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <Link
            href={isOwnerStudent ? "/my-thesis" : `/students/${thesis.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            {isOwnerStudent ? "กลับหน้าโปรไฟล์ของฉัน" : "กลับหน้ารายละเอียด"}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeNotePad}
              onChange={(e) => setIncludeNotePad(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
            />
            รวมช่องจดบันทึกขณะเข้าพบอาจารย์
          </label>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            พิมพ์ / บันทึกเป็น PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <article className="print-paper-surface mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm print:shadow-none print:border-none print:p-4 space-y-6 text-slate-800">
        {/* Document Header */}
        <header className="border-b-2 border-slate-900 pb-4 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              {branding.siteName} · {degreeMeta.full}
              {branding.academicTerm ? ` · ${branding.academicTerm}` : ""}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              แบบสรุปความคืบหน้าวิทยานิพนธ์และเตรียมเข้าพบอาจารย์
            </h1>
            <p className="text-xs text-slate-500">{branding.siteSubtitle}</p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5">
            <p>
              <strong>วันที่พิมพ์เอกสาร:</strong> {formatThaiDateTime(generatedAt)}
            </p>
            <p>
              <strong>อัปเดตความคืบหน้าล่าสุด:</strong>{" "}
              {formatThaiDateTime(thesis.lastAdvisorUpdate)}
            </p>
            <p>
              <strong>สถานะปัจจุบัน:</strong> {statusMeta.label}
            </p>
          </div>
        </header>

        {/* Section 1: Student & Thesis Info */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <p>
              <span className="text-slate-500">ชื่อ-นามสกุล:</span>{" "}
              <strong className="text-slate-900">{thesis.student.name}</strong>
              {thesis.student.studentCode && ` (${thesis.student.studentCode})`}
            </p>
            <p>
              <span className="text-slate-500">สาขา / แขนงวิจัย:</span>{" "}
              <strong className="text-slate-900">{thesis.researchArea}</strong>
            </p>
            <p>
              <span className="text-slate-500">อาจารย์ที่ปรึกษาหลัก:</span>{" "}
              <strong className="text-slate-900">
                {formatAdvisorNames(getMainAdvisors(thesis))}
              </strong>
            </p>
            <p>
              <span className="text-slate-500">อาจารย์ที่ปรึกษาร่วม:</span>{" "}
              <strong className="text-slate-900">
                {formatAdvisorNames(getCoAdvisors(thesis))}
              </strong>
            </p>
          </div>

          <div className="pt-2 border-t border-slate-200">
            <p className="text-xs text-slate-500">ชื่อหัวข้อวิทยานิพนธ์:</p>
            <p className="font-bold text-slate-900 text-sm sm:text-base leading-snug mt-0.5">
              {thesis.titleTh}
            </p>
            {thesis.titleEn && (
              <p className="text-xs text-slate-600 mt-0.5">{thesis.titleEn}</p>
            )}
          </div>

          {(thesis.manuscriptUrl ||
            thesis.slidesUrl ||
            thesis.repositoryUrl) && (
            <div className="pt-2 border-t border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-700">ลิงก์เอกสารแนบ:</p>
              {thesis.manuscriptUrl && (
                <p className="break-all">
                  • ร่างเล่มวิทยานิพนธ์:{" "}
                  <span className="text-indigo-700">{thesis.manuscriptUrl}</span>
                </p>
              )}
              {thesis.slidesUrl && (
                <p className="break-all">
                  • สไลด์นำเสนอ:{" "}
                  <span className="text-indigo-700">{thesis.slidesUrl}</span>
                </p>
              )}
              {thesis.repositoryUrl && (
                <p className="break-all">
                  • โค้ด / ข้อมูลวิจัย:{" "}
                  <span className="text-indigo-700">{thesis.repositoryUrl}</span>
                </p>
              )}
            </div>
          )}
        </section>

        {/* Section 2: Pre-Meeting Checklist (Next Meeting + Next Action + Student Notes) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 break-inside-avoid">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-indigo-900">
              กำหนดการเข้าพบอาจารย์ครั้งถัดไป
            </h2>
            {thesis.nextMeetingAt ? (
              <>
                <p className="text-sm font-bold text-slate-900">
                  {formatThaiDateTime(thesis.nextMeetingAt)}
                </p>
                <p className="text-xs text-slate-700">
                  <strong>รูปแบบ:</strong> {meetingModeLabel}
                </p>
                {thesis.nextMeetingLocation && (
                  <p className="text-xs text-slate-700 break-all">
                    <strong>สถานที่ / ลิงก์:</strong>{" "}
                    {thesis.nextMeetingLocation}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500">
                ยังไม่ได้กำหนดวันนัดหมายครั้งถัดไป
              </p>
            )}
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-4 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-amber-900">
              สิ่งที่ต้องเตรียมในครั้งต่อไป (Next Action)
            </h2>
            <p className="text-xs sm:text-sm text-amber-950 leading-relaxed whitespace-pre-line">
              {thesis.nextAction || "ยังไม่มีรายการที่มอบหมาย"}
            </p>
          </div>
        </section>

        {/* Student Reflection / Agenda */}
        <section className="rounded-xl border border-slate-200 p-4 space-y-1.5 break-inside-avoid">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
            บันทึกความคืบหน้าและประเด็นที่เตรียมปรึกษาอาจารย์ (Student Notes)
          </h2>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {thesis.studentNotes || "-"}
          </p>
        </section>

        {/* Revision Action Checklist (when items exist) */}
        {thesis.revisionTasks && thesis.revisionTasks.length > 0 && (
          <section className="rounded-xl border border-slate-200 p-4 space-y-2 break-inside-avoid">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Checklist รายการแก้ไขค้างส่ง (Revision Action Items)
              </h2>
              <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                รับรองแล้ว{" "}
                {
                  thesis.revisionTasks.filter((t) => t.status === "VERIFIED")
                    .length
                }
                /{thesis.revisionTasks.length}
              </span>
            </div>
            <ul className="space-y-1.5 text-xs">
              {thesis.revisionTasks.map((task) => {
                const statusLabel =
                  task.status === "VERIFIED"
                    ? "รับรองแล้ว"
                    : task.status === "STUDENT_DONE"
                    ? "แก้แล้ว (รอตรวจ)"
                    : "รอแก้ไข";
                return (
                  <li key={task.id} className="flex items-start gap-2">
                    <span className="font-bold text-slate-700 shrink-0">
                      {task.status === "VERIFIED"
                        ? "[✓]"
                        : task.status === "STUDENT_DONE"
                        ? "[~]"
                        : "[ ]"}
                    </span>
                    <span className="text-slate-800">
                      <strong>{task.title}</strong> ({statusLabel}
                      {task.dueDate
                        ? ` · กำหนด ${formatThaiDate(task.dueDate)}`
                        : ""}
                      )
                      {task.note ? ` — ${task.note}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Section 3: Chapter 1-5 Progress + Milestones */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 break-inside-avoid">
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                ความคืบหน้ารายบท (บทที่ 1–5)
              </h2>
              <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                เฉลี่ยรวม {thesis.averageProgress}%
              </span>
            </div>

            <div className="space-y-2.5">
              {CHAPTER_LABELS.map((ch) => {
                const val = thesis[ch.key];
                const noteText = (thesis.chapterNotes?.[ch.key] || "").trim();
                const linkItem = thesis.chapterLinks?.[ch.key];
                const linkEntries =
                  Array.isArray(linkItem?.items) && linkItem.items.length > 0
                    ? linkItem.items
                    : linkItem?.url
                    ? [
                        {
                          id: "legacy-1",
                          url: linkItem.url,
                          label: linkItem.label || "",
                          visibility: linkItem.visibility,
                        },
                      ]
                    : [];
                return (
                  <div key={ch.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{ch.full}</span>
                      <span className="font-bold tabular-nums text-slate-900">
                        {val}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 print:bg-slate-800"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                    {noteText && (
                      <p className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 text-[11px] text-slate-700 leading-relaxed whitespace-pre-line">
                        {noteText}
                      </p>
                    )}
                    {linkEntries.length > 0 && (
                      <div className="space-y-0.5 pl-1">
                        {linkEntries.map((entry, idx) => (
                          <p
                            key={entry.id || idx}
                            className="text-[11px] text-indigo-700 break-all"
                          >
                            • ลิงก์ #{idx + 1}
                            {entry.label ? ` (${entry.label}` : ""}
                            {entry.addedAt
                              ? `${entry.label ? " · " : " ("}${formatThaiDate(
                                  entry.addedAt
                                )}`
                              : ""}
                            {entry.label || entry.addedAt ? ")" : ""}:{" "}
                            {entry.url}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                เกณฑ์สำเร็จการศึกษา (Milestones)
              </h2>
              <span className="text-xs font-bold text-emerald-700 tabular-nums">
                ผ่านแล้ว {doneMilestones}/{milestoneDefs.length}
              </span>
            </div>

            <ul className="space-y-1.5 text-xs">
              {milestoneDefs.map((item) => {
                const done = Boolean(milestoneState[item.key]);
                return (
                  <li
                    key={item.key}
                    className={`flex items-center gap-2 ${
                      done ? "font-semibold text-slate-900" : "text-slate-500"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                    )}
                    <span>{item.full}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Section 4: Idea & Methodology */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 break-inside-avoid">
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              สรุปไอเดียวิจัย (Research Idea)
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {thesis.ideaSummary}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              ระเบียบวิธีวิจัย (Methodology)
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {thesis.methodology}
            </p>
          </div>
        </section>

        {/* Section 5: Recent Meeting Notes & Feedback */}
        <section className="space-y-4">
          {thesis.meetingNotes && thesis.meetingNotes.length > 0 && (
            <div className="space-y-2 break-inside-avoid">
              <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                <h2 className="text-sm font-bold text-slate-900">
                  บันทึกการเข้าพบอาจารย์และให้คำปรึกษา (เข้าพบแล้ว{" "}
                  {thesis.meetingNotes.length} ครั้ง)
                </h2>
                <span className="text-[11px] font-medium text-slate-600">
                  In-Class{" "}
                  {
                    thesis.meetingNotes.filter(
                      (m) => m.meetingType !== "ONLINE"
                    ).length
                  }{" "}
                  · Online{" "}
                  {
                    thesis.meetingNotes.filter(
                      (m) => m.meetingType === "ONLINE"
                    ).length
                  }
                </span>
              </div>
              <div className="space-y-2">
                {thesis.meetingNotes.slice(0, 8).map((mn, idx) => {
                  const sessionNo = (thesis.meetingNotes?.length ?? 0) - idx;
                  const modeLabel =
                    mn.meetingType === "ONLINE" ? "Online" : "In-Class";
                  return (
                    <div
                      key={mn.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs space-y-1"
                    >
                      <div className="flex justify-between font-semibold text-slate-800">
                        <span>
                          ครั้งที่ {sessionNo} [{modeLabel}] ·{" "}
                          {formatThaiDateTime(mn.meetingDate)} · โดย{" "}
                          {mn.author.name}
                        </span>
                        <span>เฉลี่ย ณ วันนั้น: {mn.snapshotAvg}%</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                        {mn.summary}
                      </p>
                      {mn.nextAction && (
                        <p className="text-slate-600">
                          <strong>เป้าหมายถัดไป:</strong> {mn.nextAction}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {thesis.comments && thesis.comments.length > 0 && (
            <div className="space-y-2 break-inside-avoid">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
                ข้อเสนอแนะจากอาจารย์และการตอบกลับล่าสุด
              </h2>
              <div className="space-y-2">
                {thesis.comments.slice(0, 5).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex justify-between text-slate-600">
                      <span className="font-bold text-slate-900">
                        {c.author.name} ({getRoleLabel(c.author.role)})
                      </span>
                      <span>{formatThaiDateTime(c.createdAt)}</span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-line">
                      {c.content}
                    </p>
                    {c.replies && c.replies.length > 0 && (
                      <div className="pl-3 border-l-2 border-slate-300 space-y-1 mt-1">
                        {c.replies.map((r) => (
                          <p key={r.id} className="text-slate-600">
                            <strong className="text-slate-800">
                              {r.author.name}:
                            </strong>{" "}
                            {r.content}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Section 6: Optional Handwritten Notes Area for the Meeting */}
        {includeNotePad && (
          <section className="rounded-xl border border-dashed border-slate-400 p-4 space-y-4 break-inside-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              พื้นที่จดบันทึกคำแนะนำเพิ่มเติมระหว่างเข้าพบอาจารย์
            </h2>
            <div className="space-y-6 pt-2">
              <div className="border-b border-slate-300" />
              <div className="border-b border-slate-300" />
              <div className="border-b border-slate-300" />
              <div className="border-b border-slate-300" />
            </div>
            <div className="pt-4 grid grid-cols-2 gap-8 text-xs text-slate-500">
              <div className="text-center space-y-2">
                <div className="border-b border-slate-400 pt-4" />
                <p>ลงชื่อนักศึกษา ({thesis.student.name})</p>
              </div>
              <div className="text-center space-y-2">
                <div className="border-b border-slate-400 pt-4" />
                <p>ลงชื่ออาจารย์ที่ปรึกษา</p>
              </div>
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
