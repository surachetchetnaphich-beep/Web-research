"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarClock,
  ClipboardList,
  ClockAlert,
  FlaskConical,
  Lightbulb,
  MessageSquare,
  Printer,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { MilestoneDefinition, ThesisItem } from "@/types/thesis";
import {
  formatAdvisorNames,
  formatThaiDateTime,
  getCoAdvisors,
  getDaysSince,
  getDegreeMeta,
  getMainAdvisors,
  getStatusMeta,
  isInactiveStudent,
} from "@/lib/thesis-utils";
import { OverallProgressBadge } from "@/components/ProgressBars";
import ChapterNotesProgress from "@/components/ChapterNotesProgress";
import MeetingAppointmentBox from "@/components/MeetingBadge";
import MilestoneChecklist from "@/components/MilestoneChecklist";
import DraftLinksBar from "@/components/DraftLinksBar";
import MentorBadge from "@/components/MentorBadge";
import UserAvatar from "@/components/UserAvatar";
import RevisionTasksPanel from "@/components/RevisionTasksPanel";
import { buildAiChatPromptUrl } from "@/lib/ai-agent-shared";

interface StudentSpotlightCardProps {
  thesis: ThesisItem;
  milestoneDefinitions: MilestoneDefinition[];
}

export default function StudentSpotlightCard({
  thesis,
  milestoneDefinitions,
}: StudentSpotlightCardProps) {
  const statusMeta = getStatusMeta(thesis.status);
  const degreeMeta = getDegreeMeta(thesis.degreeLevel);
  const mainAdvisors = getMainAdvisors(thesis);
  const coAdvisors = getCoAdvisors(thesis);
  const inactive = isInactiveStudent(thesis.lastAdvisorUpdate, thesis.status);
  const inactiveDays = getDaysSince(thesis.lastAdvisorUpdate);

  return (
    <section className="rounded-2xl border-2 border-indigo-400 bg-gradient-to-br from-indigo-50/70 via-white to-white p-5 sm:p-6 shadow-md space-y-5">
      {/* Spotlight Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 border-b border-indigo-100 pb-4">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              วิทยานิพนธ์ของฉัน ({degreeMeta.short})
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${degreeMeta.badgeClass}`}
            >
              {degreeMeta.full}
            </span>
            <MentorBadge
              mentorInfo={thesis.mentorInfo}
              size="sm"
              showBestCount
            />
            <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {thesis.researchArea}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            {inactive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                <ClockAlert className="h-3 w-3" />
                ไม่อัปเดต {inactiveDays} วัน
              </span>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
            {thesis.titleTh}
          </h2>
          {thesis.titleEn && (
            <p className="text-xs sm:text-sm text-slate-500">{thesis.titleEn}</p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <UserAvatar
                name={thesis.student.name}
                avatarUrl={thesis.student.avatarUrl}
                role="STUDENT"
                degreeLevel={thesis.degreeLevel}
                size="xs"
              />
              <span>
                นักศึกษา:{" "}
                <strong className="text-slate-900">{thesis.student.name}</strong>
                {thesis.student.studentCode && ` (${thesis.student.studentCode})`}
              </span>
            </span>
            {mainAdvisors.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <UserCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                ที่ปรึกษาหลัก:{" "}
                <strong className="text-slate-800">
                  {formatAdvisorNames(mainAdvisors)}
                </strong>
              </span>
            )}
            {coAdvisors.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <UserCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                ที่ปรึกษาร่วม:{" "}
                <strong className="text-slate-800">
                  {formatAdvisorNames(coAdvisors)}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
          <OverallProgressBadge value={thesis.averageProgress} />
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <CalendarClock className="h-3.5 w-3.5 text-indigo-500" />
            อัปเดตล่าสุด: {formatThaiDateTime(thesis.lastAdvisorUpdate)}
          </span>
        </div>
      </div>

      {/* Own Next Meeting + Own Next Action (High Priority) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div>
          {thesis.nextMeetingAt || thesis.nextMeetingType ? (
            <MeetingAppointmentBox
              studentName={thesis.student.name}
              titleTh={thesis.titleTh}
              nextAction={thesis.nextAction}
              nextMeetingAt={thesis.nextMeetingAt}
              nextMeetingType={thesis.nextMeetingType}
              nextMeetingLocation={thesis.nextMeetingLocation}
            />
          ) : (
            <div className="h-full rounded-xl border border-dashed border-slate-200 bg-white/80 p-3.5 flex flex-col justify-center">
              <p className="text-xs font-bold text-slate-700">
                วันนัดพบอาจารย์ครั้งถัดไปของฉัน
              </p>
              <p className="mt-1 text-xs text-slate-500">
                ยังไม่มีกำหนดการนัดหมายในขณะนี้
              </p>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 flex flex-col justify-center">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 mb-1">
            <ClipboardList className="h-4 w-4" />
            สิ่งที่ฉันต้องเตรียมในครั้งต่อไป (My Next Action)
          </div>
          <p className="text-sm text-amber-950 leading-relaxed">
            {thesis.nextAction || "ยังไม่มีรายการที่อาจารย์มอบหมายในขณะนี้"}
          </p>
        </div>
      </div>

      {/* Revision Action Checklist (compact) */}
      <div className="rounded-xl border border-indigo-100 bg-white p-4">
        <RevisionTasksPanel
          thesisId={thesis.id}
          initialTasks={thesis.revisionTasks || []}
          currentUserId={thesis.studentId}
          isOwnerStudent
          canVerify={false}
          compact
        />
      </div>

      {/* Chapter 1-5 Progress & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-2 rounded-xl border border-indigo-100 bg-white p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">
              ความคืบหน้ารายบทของฉัน (บทที่ 1–5)
            </span>
            <span className="font-bold text-indigo-700 tabular-nums">
              เฉลี่ยรวม {thesis.averageProgress}%
            </span>
          </div>
          <ChapterNotesProgress
            thesisId={thesis.id}
            progress={thesis}
            initialChapterNotes={thesis.chapterNotes}
            initialChapterLinks={thesis.chapterLinks}
            editable
            canEditLinks
          />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-emerald-100 bg-white p-4">
          <MilestoneChecklist
            compact
            milestones={thesis}
            definitions={milestoneDefinitions}
          />
        </div>
      </div>

      {/* Idea, Methodology & Own Draft Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 mb-1">
            <Lightbulb className="h-3.5 w-3.5" />
            สรุปไอเดียวิจัยของฉัน
          </div>
          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
            {thesis.ideaSummary}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 mb-1">
            <FlaskConical className="h-3.5 w-3.5" />
            ระเบียบวิธีวิจัยของฉัน
          </div>
          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
            {thesis.methodology}
          </p>
        </div>
      </div>

      {(thesis.manuscriptUrl || thesis.slidesUrl || thesis.repositoryUrl) && (
        <div className="rounded-xl border border-indigo-100 bg-white p-3.5">
          <p className="text-xs font-semibold text-slate-700 mb-2">
            ลิงก์เอกสารของฉัน:
          </p>
          <DraftLinksBar
            compact
            manuscriptUrl={thesis.manuscriptUrl}
            slidesUrl={thesis.slidesUrl}
            repositoryUrl={thesis.repositoryUrl}
          />
        </div>
      )}

      {/* Quick Actions Footer */}
      <div className="pt-3 border-t border-indigo-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-indigo-600" />
            เข้าพบอาจารย์แล้ว:{" "}
            <strong className="text-slate-800 tabular-nums">
              {thesis._count?.meetingNotes ?? 0} ครั้ง
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-teal-600" />
            ข้อเสนอแนะจากอาจารย์:{" "}
            <strong className="text-slate-800 tabular-nums">
              {thesis._count?.comments ?? 0} รายการ
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={buildAiChatPromptUrl(
              "ช่วยสรุปความคืบหน้า รายการ Revision Checklist ที่ฉันต้องทำ และช่วยจัดลำดับประเด็นสำคัญเพื่อเตรียมตัวเข้าพบอาจารย์ครั้งถัดไปหน่อย"
            )}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-gradient-to-r from-violet-50 to-indigo-50 px-3.5 py-2 text-xs font-semibold text-violet-900 hover:from-violet-100 hover:to-indigo-100 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            AI เตรียมพบอาจารย์
          </Link>
          <Link
            href="/mentor"
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
          >
            <Award className="h-3.5 w-3.5" />
            {thesis.mentorInfo?.isMentor
              ? "กระดาน Mentor (ตอบคำถามเพื่อน)"
              : "ขอคำแนะนำจาก Mentor"}
          </Link>
          <Link
            href={thesis.advisor ? `/chat?peer=${thesis.advisor.id}` : "/chat"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            แชตกับอาจารย์
          </Link>
          <Link
            href="/my-thesis"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            แก้ไขโปรไฟล์ / ลิงก์ / บันทึกของฉัน
          </Link>
          <Link
            href={`/students/${thesis.id}/report`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF สรุปก่อนเข้าพบอาจารย์
          </Link>
          <Link
            href={`/students/${thesis.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            ดูรายละเอียด & ตอบข้อเสนอแนะ
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
