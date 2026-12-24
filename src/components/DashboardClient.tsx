"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ClockAlert,
  Download,
  Filter,
  FlaskConical,
  GraduationCap,
  LayoutGrid,
  Lightbulb,
  MessageSquare,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  Star,
  Table2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  AnnouncementItem,
  AuthUser,
  LoginActivityStats,
  ResearchLibraryItemDto,
  SiteBranding,
  ThesisItem,
} from "@/types/thesis";
import {
  CHAPTER_LABELS,
  formatAdvisorNames,
  formatRelativeThaiTime,
  formatThaiDateTime,
  getCoAdvisors,
  getDaysSince,
  getDegreeMeta,
  getLatestActivityTime,
  getMainAdvisors,
  getMilestonesForDegree,
  getProgressColor,
  getStatusMeta,
  isInactiveStudent,
  isThesisSupervisedBy,
  isUserOnline,
} from "@/lib/thesis-utils";
import { downloadThesesCsv } from "@/lib/export-utils";
import {
  ChapterProgressBars,
  OverallProgressBadge,
} from "@/components/ProgressBars";
import DashboardAnnouncements from "@/components/DashboardAnnouncements";
import DashboardSharedLibrary from "@/components/DashboardSharedLibrary";
import MeetingAppointmentBox from "@/components/MeetingBadge";
import UpcomingMeetingsStrip from "@/components/UpcomingMeetingsStrip";
import MilestoneChecklist from "@/components/MilestoneChecklist";
import DraftLinksBar from "@/components/DraftLinksBar";
import StudentSpotlightCard from "@/components/StudentSpotlightCard";
import ResearchLeadersStrip from "@/components/ResearchLeadersStrip";
import LoginActivitySummary from "@/components/LoginActivitySummary";
import MentorBadge from "@/components/MentorBadge";
import UserAvatar from "@/components/UserAvatar";

interface DashboardClientProps {
  user: AuthUser;
  branding: SiteBranding;
  initialTheses: ThesisItem[];
  initialAnnouncements: AnnouncementItem[];
  initialSharedLibrary?: ResearchLibraryItemDto[];
  loginActivityStats: LoginActivityStats;
}

export default function DashboardClient({
  user,
  branding,
  initialTheses,
  initialAnnouncements,
  initialSharedLibrary = [],
  loginActivityStats,
}: DashboardClientProps) {
  const [search, setSearch] = useState("");
  const [degreeTab, setDegreeTab] = useState<"ALL" | "MASTER" | "DOCTORAL">("ALL");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [onlyMyAssigned, setOnlyMyAssigned] = useState(false);
  const [sortBy, setSortBy] = useState<
    "code" | "progress_desc" | "progress_asc" | "updated" | "meeting"
  >("code");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const canManageProgress = user.role === "ADMIN" || user.role === "ADVISOR";
  const canManageThesisItem = (t: ThesisItem) =>
    canManageProgress ||
    (user.role === "CO_ADVISOR" && isThesisSupervisedBy(t, user.id));
  const canExportReport = user.role !== "STUDENT";
  const isStudent = user.role === "STUDENT";

  const myOwnThesis = useMemo(
    () =>
      isStudent
        ? initialTheses.find((t) => t.studentId === user.id) || null
        : null,
    [initialTheses, isStudent, user.id]
  );

  const masterCount = useMemo(
    () => initialTheses.filter((t) => t.degreeLevel !== "DOCTORAL").length,
    [initialTheses]
  );
  const doctoralCount = useMemo(
    () => initialTheses.filter((t) => t.degreeLevel === "DOCTORAL").length,
    [initialTheses]
  );

  // Active cohort dataset (Faculty/Admin can toggle ALL / MASTER / DOCTORAL; Students already receive only their own degree from server)
  const cohortTheses = useMemo(() => {
    if (isStudent || degreeTab === "ALL") return initialTheses;
    return initialTheses.filter((t) => t.degreeLevel === degreeTab);
  }, [initialTheses, isStudent, degreeTab]);

  // For students, show classmates separately in the peer learning section so they never confuse peers with their own work
  const boardSourceTheses = useMemo(
    () =>
      isStudent && myOwnThesis
        ? cohortTheses.filter((t) => t.id !== myOwnThesis.id)
        : cohortTheses,
    [cohortTheses, isStudent, myOwnThesis]
  );

  const researchAreas = useMemo(() => {
    const set = new Set(cohortTheses.map((t) => t.researchArea));
    return Array.from(set).sort();
  }, [cohortTheses]);

  const myAssignedCount = useMemo(() => {
    if (user.role === "ADVISOR" || user.role === "CO_ADVISOR") {
      return initialTheses.filter((t) => isThesisSupervisedBy(t, user.id))
        .length;
    }
    return 0;
  }, [initialTheses, user.id, user.role]);

  const filteredTheses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = boardSourceTheses.filter((t) => {
      if (
        (user.role === "ADVISOR" || user.role === "CO_ADVISOR") &&
        onlyMyAssigned
      ) {
        if (!isThesisSupervisedBy(t, user.id)) return false;
      }
      if (areaFilter !== "ALL" && t.researchArea !== areaFilter) return false;
      if (statusFilter === "INACTIVE_14") {
        if (!isInactiveStudent(t.lastAdvisorUpdate, t.status)) return false;
      } else if (statusFilter !== "ALL" && t.status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          t.student.name,
          t.student.studentCode || "",
          t.titleTh,
          t.titleEn || "",
          t.researchArea,
          t.ideaSummary,
          t.methodology,
          t.nextAction,
          ...getMainAdvisors(t).map((a) => a.name),
          ...getCoAdvisors(t).map((a) => a.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "progress_desc") return b.averageProgress - a.averageProgress;
      if (sortBy === "progress_asc") return a.averageProgress - b.averageProgress;
      if (sortBy === "updated") {
        return (
          new Date(b.lastAdvisorUpdate).getTime() -
          new Date(a.lastAdvisorUpdate).getTime()
        );
      }
      if (sortBy === "meeting") {
        const aTime = a.nextMeetingAt
          ? new Date(a.nextMeetingAt).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bTime = b.nextMeetingAt
          ? new Date(b.nextMeetingAt).getTime()
          : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      }
      return (a.student.studentCode || a.student.name).localeCompare(
        b.student.studentCode || b.student.name
      );
    });
  }, [
    boardSourceTheses,
    search,
    areaFilter,
    statusFilter,
    onlyMyAssigned,
    sortBy,
    user.id,
    user.role,
  ]);

  const stats = useMemo(() => {
    const total = cohortTheses.length;
    const avgGroup =
      total > 0
        ? Math.round(
            cohortTheses.reduce((acc, t) => acc + t.averageProgress, 0) / total
          )
        : 0;
    const onTrackCount = cohortTheses.filter(
      (t) => t.status === "ON_TRACK" || t.status === "COMPLETED"
    ).length;
    const attentionCount = cohortTheses.filter(
      (t) => t.status === "NEEDS_ATTENTION" || t.status === "AT_RISK"
    ).length;
    const inactiveCount = cohortTheses.filter((t) =>
      isInactiveStudent(t.lastAdvisorUpdate, t.status)
    ).length;
    const latestUpdate = cohortTheses.reduce<string | null>((latest, t) => {
      if (!latest) return t.lastAdvisorUpdate;
      return new Date(t.lastAdvisorUpdate) > new Date(latest)
        ? t.lastAdvisorUpdate
        : latest;
    }, null);

    return {
      total,
      avgGroup,
      onTrackCount,
      attentionCount,
      inactiveCount,
      latestUpdate,
    };
  }, [cohortTheses]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Users className="h-3.5 w-3.5" />
              {branding.siteName}
            </span>
            {branding.academicTerm && (
              <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                {branding.academicTerm}
              </span>
            )}
            {isStudent && (
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${
                  getDegreeMeta(user.degreeLevel).badgeClass
                }`}
              >
                กลุ่มนักศึกษา{getDegreeMeta(user.degreeLevel).full}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            ภาพรวมความคืบหน้าวิทยานิพนธ์กลุ่มวิจัย
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            ติดตามความก้าวหน้าบทที่ 1–5 แลกเปลี่ยนแนวคิดและระเบียบวิธีวิจัย พร้อมดูสิ่งที่ต้องเตรียมในครั้งถัดไป
          </p>
        </div>

        {/* Role-specific Primary Action */}
        <div className="flex flex-wrap items-center gap-2">
          {user.role === "ADMIN" && (
            <>
              <Link
                href="/advisor?tab=users"
                className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-800 hover:bg-purple-100 transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                สร้างบัญชีอาจารย์ / ผู้ใช้
              </Link>
              <Link
                href="/advisor?tab=students"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                จัดการนักศึกษา & ความคืบหน้า
              </Link>
            </>
          )}

          {user.role === "ADVISOR" && (
            <>
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setOnlyMyAssigned(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    !onlyMyAssigned
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  ทั้งหมด ({initialTheses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyMyAssigned(true)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    onlyMyAssigned
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  ที่ปรึกษาหลัก ({myAssignedCount})
                </button>
              </div>
              <Link
                href="/advisor"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" />
                อัปเดตความคืบหน้า & จัดการนักศึกษา
              </Link>
            </>
          )}

          {user.role === "STUDENT" && (
            <>
              {user.thesisId && (
                <Link
                  href={`/students/${user.thesisId}/report`}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                >
                  <Printer className="h-4 w-4" />
                  PDF สรุปของฉัน
                </Link>
              )}
              <Link
                href="/my-thesis"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                <BookOpen className="h-4 w-4" />
                แก้ไขโปรไฟล์และบันทึกของฉัน
              </Link>
            </>
          )}

          {user.role === "CO_ADVISOR" && (
            <>
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setOnlyMyAssigned(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    !onlyMyAssigned
                      ? "bg-teal-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  นักศึกษาทั้งหมด ({initialTheses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyMyAssigned(true)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    onlyMyAssigned
                      ? "bg-teal-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  เฉพาะที่ฉันดูแล ({myAssignedCount})
                </button>
              </div>
              <Link
                href="/advisor"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" />
                อัปเดตความคืบหน้า นศ. ในดูแล ({myAssignedCount})
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Faculty / Admin Cohort Switcher (ALL / MASTER / DOCTORAL) */}
      {!isStudent && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <GraduationCap className="h-4 w-4 text-indigo-600" />
            <span>เลือกระดับหลักสูตร (นักศึกษา ป.โท และ ป.เอก แยกข้อมูลกันอย่างอิสระ):</span>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-1">
            <button
              type="button"
              onClick={() => setDegreeTab("ALL")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                degreeTab === "ALL"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ทั้งหมด ({initialTheses.length})
            </button>
            <button
              type="button"
              onClick={() => setDegreeTab("MASTER")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                degreeTab === "MASTER"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-sky-800"
              }`}
            >
              ป.โท ({masterCount})
            </button>
            <button
              type="button"
              onClick={() => setDegreeTab("DOCTORAL")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                degreeTab === "DOCTORAL"
                  ? "bg-fuchsia-700 text-white shadow-sm"
                  : "text-slate-600 hover:text-fuchsia-800"
              }`}
            >
              ป.เอก ({doctoralCount})
            </button>
          </div>
        </div>
      )}

      {/* Student's Own Thesis Spotlight (shown prominently at the top for students) */}
      {isStudent && myOwnThesis && (
        <StudentSpotlightCard
          thesis={myOwnThesis}
          milestoneDefinitions={getMilestonesForDegree(
            myOwnThesis.degreeLevel,
            branding.milestoneDefinitions,
            branding.doctoralMilestoneDefinitions
          )}
        />
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              นักศึกษาในกลุ่มวิจัย
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.total}{" "}
            <span className="text-sm font-medium text-slate-500">คน</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ครอบคลุม {researchAreas.length} แขนงการวิจัย
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              ความคืบหน้าเฉลี่ยทั้งกลุ่ม
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.avgGroup}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${getProgressColor(stats.avgGroup)}`}
              style={{ width: `${stats.avgGroup}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              สถานะความก้าวหน้า
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="inline-flex items-center gap-1 text-lg font-bold text-emerald-700 tabular-nums">
              <CheckCircle2 className="h-4 w-4" /> {stats.onTrackCount}
            </span>
            <span className="text-xs text-slate-400">|</span>
            <span className="inline-flex items-center gap-1 text-lg font-bold text-amber-600 tabular-nums">
              {stats.attentionCount}
              <span className="text-xs font-medium text-slate-500">
                ต้องติดตาม
              </span>
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            ตามแผน {stats.onTrackCount} คน · เร่งติดตาม {stats.attentionCount} คน
            {stats.inactiveCount > 0 && (
              <span className="font-semibold text-rose-600">
                {" "}
                · เงียบ &gt;14 วัน ({stats.inactiveCount})
              </span>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              อัปเดตล่าสุดในระบบ
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <CalendarClock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 text-base font-bold text-slate-900">
            {stats.latestUpdate ? formatThaiDateTime(stats.latestUpdate) : "-"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            บันทึกเวลาอัตโนมัติเมื่ออาจารย์อัปเดต
          </p>
        </div>
      </div>

      {/* Cumulative Login Stats (Master + Doctoral together) & Top 3 Active Students */}
      <LoginActivitySummary
        user={user}
        stats={loginActivityStats}
        degreeTab={degreeTab}
      />

      {/* Announcements & Resource Links Strip */}
      <DashboardAnnouncements
        user={user}
        announcements={initialAnnouncements}
      />

      {/* Central Shared Research Library Strip */}
      <DashboardSharedLibrary
        user={user}
        items={initialSharedLibrary}
        degreeTab={degreeTab}
      />

      {/* Upcoming Meetings Strip (Faculty/Admin only; Students see their own meeting in Spotlight above) */}
      {!isStudent && <UpcomingMeetingsStrip theses={cohortTheses} />}

      {/* Research Leaders & Recommended Role Models */}
      <ResearchLeadersStrip
        theses={cohortTheses}
        milestoneDefinitions={branding.milestoneDefinitions}
        doctoralMilestoneDefinitions={branding.doctoralMilestoneDefinitions}
        currentUserId={user.id}
      />

      {/* Peer Learning Section Header for Students */}
      {isStudent && myOwnThesis && boardSourceTheses.length > 0 && (
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              เพื่อนร่วมกลุ่มวิจัย (สำหรับแลกเปลี่ยนเรียนรู้ —{" "}
              {boardSourceTheses.length} คน)
            </h2>
            <p className="text-xs text-slate-500">
              ข้อมูลและวันนัดหมายของคุณถูกแยกแสดงเด่นไว้ด้านบนแล้ว ส่วนด้านล่างคือความคืบหน้าและแนวคิดวิจัยของเพื่อนร่วมกลุ่ม
            </p>
          </div>
        </div>
      )}

      {/* Empty Initial State (when DB has 0 students yet) */}
      {initialTheses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-indigo-200 bg-white p-10 sm:p-14 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <GraduationCap className="h-8 w-8" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900">
              ระบบพร้อมใช้งาน — ยังไม่มีรายชื่อนักศึกษาในระบบ
            </h2>
            <p className="text-sm text-slate-500">
              {user.role === "ADMIN"
                ? "เริ่มต้นด้วยการสร้างบัญชีอาจารย์ที่ปรึกษาหลัก / อาจารย์ที่ปรึกษาร่วม และเพิ่มรายชื่อนักศึกษาปริญญาโทพร้อมหัวข้อวิจัยได้เลย"
                : canManageProgress
                ? "คุณสามารถเพิ่มรายชื่อนักศึกษาและหัวข้อวิจัยได้จากแผงจัดการด้านบน"
                : "กรุณารอผู้ดูแลระบบหรืออาจารย์ที่ปรึกษาหลักเพิ่มข้อมูลนักศึกษาเข้าสู่ระบบ"}
            </p>
          </div>
          {canManageProgress && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {user.role === "ADMIN" && (
                <Link
                  href="/advisor?tab=users"
                  className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-5 py-2.5 text-sm font-semibold text-purple-800 hover:bg-purple-100"
                >
                  <UserPlus className="h-4 w-4" />
                  1. สร้างบัญชีอาจารย์ที่ปรึกษา / Co-Advisor
                </Link>
              )}
              <Link
                href="/advisor?tab=students"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                {user.role === "ADMIN"
                  ? "2. เพิ่มนักศึกษาคนแรก"
                  : "เพิ่มนักศึกษาคนแรก"}
              </Link>
            </div>
          )}
        </div>
      ) : isStudent && myOwnThesis && boardSourceTheses.length === 0 ? null : (
        <>
          {/* Filter & View Bar */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อนักศึกษา, อาจารย์, หัวข้อวิจัย, ไอเดีย, หรือระเบียบวิธีวิจัย..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Filter className="h-3.5 w-3.5" />
                </div>

                <select
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">ทุกสาขาวิจัย</option>
                  {researchAreas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">ทุกสถานะ</option>
                  <option value="ON_TRACK">ตามแผนที่กำหนด</option>
                  <option value="NEEDS_ATTENTION">ต้องติดตามใกล้ชิด</option>
                  <option value="AT_RISK">ล่าช้ากว่าแผน</option>
                  <option value="COMPLETED">พร้อมสอบ / เสร็จสมบูรณ์</option>
                  <option value="INACTIVE_14">
                    ไม่อัปเดตเกิน 14 วัน ({stats.inactiveCount})
                  </option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="code">เรียงตามรหัสนักศึกษา</option>
                  <option value="meeting">วันนัดพบใกล้สุด</option>
                  <option value="progress_desc">ความคืบหน้า (มาก → น้อย)</option>
                  <option value="progress_asc">ความคืบหน้า (น้อย → มาก)</option>
                  <option value="updated">อัปเดตล่าสุด</option>
                </select>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("cards")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === "cards"
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    การ์ด
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === "table"
                        ? "bg-white text-indigo-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    ตาราง
                  </button>
                </div>

                {canExportReport && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadThesesCsv(
                          filteredTheses,
                          branding.milestoneDefinitions,
                          branding.doctoralMilestoneDefinitions
                        )
                      }
                      title="ดาวน์โหลดตารางความคืบหน้าเป็นไฟล์ Excel (.csv)"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Excel
                    </button>
                    <Link
                      href={
                        degreeTab === "ALL"
                          ? "/report"
                          : `/report?degree=${degreeTab}`
                      }
                      title="เปิดหน้าพิมพ์รายงานสรุป / บันทึกเป็น PDF"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      รายงาน PDF
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {isStudent && myOwnThesis && boardSourceTheses.length === 0 ? null : filteredTheses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-base font-semibold text-slate-700">
                ไม่พบข้อมูลนักศึกษาตามเงื่อนไขที่ค้นหา
              </p>
              <p className="mt-1 text-sm text-slate-500">
                ลองล้างตัวกรองหรือค้นหาด้วยคำสำคัญอื่น
              </p>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {filteredTheses.map((thesis) => {
                const statusMeta = getStatusMeta(thesis.status);
                const isOwn = thesis.studentId === user.id;
                const isMyAdvisee =
                  (user.role === "ADVISOR" || user.role === "CO_ADVISOR") &&
                  isThesisSupervisedBy(thesis, user.id);
                const mainAdvisors = getMainAdvisors(thesis);
                const coAdvisors = getCoAdvisors(thesis);
                const inactive = isInactiveStudent(
                  thesis.lastAdvisorUpdate,
                  thesis.status
                );
                const inactiveDays = getDaysSince(thesis.lastAdvisorUpdate);

                return (
                  <article
                    key={thesis.id}
                    className={`group rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md flex flex-col justify-between ${
                      isOwn
                        ? "border-indigo-300 ring-1 ring-indigo-100"
                        : "border-slate-200/80 hover:border-indigo-200"
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Top Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="relative shrink-0 mt-0.5">
                            <UserAvatar
                              name={thesis.student.name}
                              avatarUrl={thesis.student.avatarUrl}
                              role="STUDENT"
                              degreeLevel={thesis.degreeLevel}
                              size="md"
                            />
                            <span
                              className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                                isUserOnline(thesis.student.lastActiveAt)
                                  ? "bg-emerald-500"
                                  : "bg-slate-300"
                              }`}
                              title={
                                isUserOnline(thesis.student.lastActiveAt)
                                  ? "กำลังออนไลน์อยู่ขณะนี้"
                                  : `เข้าใช้งานล่าสุด: ${formatRelativeThaiTime(
                                      getLatestActivityTime(
                                        thesis.student.lastActiveAt,
                                        thesis.student.lastLoginAt
                                      )
                                    )}`
                              }
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-base font-bold text-slate-900">
                                {thesis.student.name}
                              </h2>
                            <span
                              className={`rounded-full border px-2 py-0 text-[10px] font-bold ${
                                getDegreeMeta(thesis.degreeLevel).badgeClass
                              }`}
                            >
                              {getDegreeMeta(thesis.degreeLevel).short}
                            </span>
                            <MentorBadge mentorInfo={thesis.mentorInfo} />
                            {thesis.isFeatured && (
                              <span
                                title={thesis.featuredNote || "แบบอย่างที่อาจารย์แนะนำให้เข้าไปศึกษา"}
                                className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0 text-[10px] font-bold text-white"
                              >
                                <Star className="h-2.5 w-2.5 fill-white" />
                                แนะนำให้ศึกษา
                              </span>
                            )}
                            {isUserOnline(thesis.student.lastActiveAt) && (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0 text-[10px] font-semibold text-emerald-700">
                                ออนไลน์
                              </span>
                            )}
                            {thesis.student.studentCode && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                                {thesis.student.studentCode}
                              </span>
                            )}
                            {isOwn && (
                              <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                วิทยานิพนธ์ของฉัน
                              </span>
                            )}
                            {isMyAdvisee && (
                              <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                อยู่ในความดูแล
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700">
                              {thesis.researchArea}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium ${statusMeta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                              />
                              {statusMeta.label}
                            </span>
                            {inactive && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">
                                <ClockAlert className="h-3 w-3" />
                                ไม่อัปเดต {inactiveDays} วัน
                              </span>
                            )}
                          </div>

                          {(mainAdvisors.length > 0 || coAdvisors.length > 0) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              {mainAdvisors.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                                  หลัก: {formatAdvisorNames(mainAdvisors)}
                                </span>
                              )}
                              {coAdvisors.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                                  ร่วม: {formatAdvisorNames(coAdvisors)}
                                </span>
                              )}
                            </div>
                          )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          <OverallProgressBadge value={thesis.averageProgress} />
                        </div>
                      </div>

                      {/* Thesis Title */}
                      <div className="border-l-4 border-indigo-500 pl-3">
                        <Link
                          href={`/students/${thesis.id}`}
                          className="text-sm sm:text-base font-semibold text-slate-900 hover:text-indigo-700 transition-colors leading-snug block"
                        >
                          {thesis.titleTh}
                        </Link>
                        {thesis.titleEn && (
                          <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                            {thesis.titleEn}
                          </p>
                        )}
                      </div>

                      {/* Idea & Methodology */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 mb-1">
                            <Lightbulb className="h-3.5 w-3.5" />
                            สรุปไอเดียวิจัย (Idea)
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {thesis.ideaSummary}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-3">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 mb-1">
                            <FlaskConical className="h-3.5 w-3.5" />
                            ระเบียบวิธีวิจัย (Methodology)
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {thesis.methodology}
                          </p>
                        </div>
                      </div>

                      {/* Chapter 1-5 Progress Bars */}
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                          <span className="font-semibold text-slate-700">
                            ความคืบหน้ารายบท (บทที่ 1–5)
                          </span>
                          <span className="tabular-nums">
                            เฉลี่ยรวม{" "}
                            <strong className="text-slate-900">
                              {thesis.averageProgress}%
                            </strong>
                          </span>
                        </div>
                        <ChapterProgressBars progress={thesis} />
                      </div>

                      {/* Draft Links (Manuscript / Slides / Repo) */}
                      <DraftLinksBar
                        compact
                        manuscriptUrl={thesis.manuscriptUrl}
                        slidesUrl={thesis.slidesUrl}
                        repositoryUrl={thesis.repositoryUrl}
                        hiddenByPrivacy={thesis.linksHiddenByPrivacy}
                      />

                      {/* Milestones Checklist */}
                      <MilestoneChecklist
                        compact
                        milestones={thesis}
                        definitions={getMilestonesForDegree(
                          thesis.degreeLevel,
                          branding.milestoneDefinitions,
                          branding.doctoralMilestoneDefinitions
                        )}
                      />

                      {/* Next Meeting (Shown for faculty/admin or own card; hidden on classmate cards so students never confuse peer meetings with their own) */}
                      {!isStudent && (
                        <MeetingAppointmentBox
                          studentName={thesis.student.name}
                          titleTh={thesis.titleTh}
                          nextAction={thesis.nextAction}
                          nextMeetingAt={thesis.nextMeetingAt}
                          nextMeetingType={thesis.nextMeetingType}
                          nextMeetingLocation={thesis.nextMeetingLocation}
                        />
                      )}

                      {/* Next Action */}
                      <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 mb-1">
                          <ClipboardList className="h-3.5 w-3.5" />
                          สิ่งที่ต้องเตรียมในครั้งต่อไป (Next Action / Preparation)
                        </div>
                        <p className="text-xs sm:text-[13px] text-amber-950/90 leading-relaxed">
                          {thesis.nextAction || "ยังไม่ได้ระบุแผนงานครั้งต่อไป"}
                        </p>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                          อัปเดต: {formatThaiDateTime(thesis.lastAdvisorUpdate)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5 text-indigo-500" />
                          เข้าพบ {thesis._count?.meetingNotes ?? 0} ครั้ง
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                          {thesis._count?.comments ?? 0} ข้อเสนอแนะ
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isStudent &&
                          myOwnThesis &&
                          !myOwnThesis.mentorInfo?.isMentor &&
                          thesis.mentorInfo?.isMentor &&
                          !isOwn && (
                            <Link
                              href={`/mentor?ask=${thesis.studentId}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
                            >
                              <Award className="h-3 w-3" />
                              ขอคำแนะนำ
                            </Link>
                          )}
                        {canManageThesisItem(thesis) && (
                          <Link
                            href={`/advisor?student=${thesis.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                            ปรับ %
                          </Link>
                        )}
                        <Link
                          href={`/students/${thesis.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                        >
                          ดูรายละเอียด
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[960px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-4">นักศึกษา & หัวข้อวิจัย</th>
                      {CHAPTER_LABELS.map((c) => (
                        <th key={c.key} className="py-3.5 px-2 text-center w-20">
                          {c.short}
                        </th>
                      ))}
                      <th className="py-3.5 px-3 text-center w-24">เฉลี่ยรวม</th>
                      {!isStudent && (
                        <th className="py-3.5 px-3 w-44">วันนัดพบ</th>
                      )}
                      <th className="py-3.5 px-4 w-60">สิ่งที่ต้องเตรียมครั้งต่อไป</th>
                      <th className="py-3.5 px-3 w-36">อัปเดตล่าสุด</th>
                      <th className="py-3.5 px-4 text-right w-28">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredTheses.map((thesis) => {
                      const statusMeta = getStatusMeta(thesis.status);
                      return (
                        <tr
                          key={thesis.id}
                          className="hover:bg-indigo-50/30 transition-colors align-top"
                        >
                          <td className="py-3.5 px-4 max-w-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900 text-sm">
                                {thesis.student.name}
                              </span>
                              <MentorBadge mentorInfo={thesis.mentorInfo} />
                              <span
                                className={`inline-block h-2 w-2 rounded-full ${statusMeta.dotClass}`}
                                title={statusMeta.label}
                              />
                            </div>
                            <p className="mt-0.5 text-slate-700 font-medium line-clamp-2">
                              {thesis.titleTh}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {thesis.researchArea}
                              {getMainAdvisors(thesis).length > 0
                                ? ` · หลัก: ${formatAdvisorNames(
                                    getMainAdvisors(thesis)
                                  )}`
                                : ""}
                              {getCoAdvisors(thesis).length > 0
                                ? ` · ร่วม: ${formatAdvisorNames(
                                    getCoAdvisors(thesis)
                                  )}`
                                : ""}
                            </p>
                          </td>

                          {CHAPTER_LABELS.map((c) => {
                            const val = thesis[c.key];
                            return (
                              <td key={c.key} className="py-3.5 px-2 text-center">
                                <span className="font-bold tabular-nums text-slate-700">
                                  {val}%
                                </span>
                                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${getProgressColor(
                                      val
                                    )}`}
                                    style={{ width: `${val}%` }}
                                  />
                                </div>
                              </td>
                            );
                          })}

                          <td className="py-3.5 px-3 text-center">
                            <span className="inline-flex items-center justify-center rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-1 text-sm font-bold text-indigo-700 tabular-nums">
                              {thesis.averageProgress}%
                            </span>
                          </td>

                          {!isStudent && (
                            <td className="py-3.5 px-3">
                              {thesis.nextMeetingAt || thesis.nextMeetingType ? (
                                <MeetingAppointmentBox
                                  compact
                                  studentName={thesis.student.name}
                                  titleTh={thesis.titleTh}
                                  nextAction={thesis.nextAction}
                                  nextMeetingAt={thesis.nextMeetingAt}
                                  nextMeetingType={thesis.nextMeetingType}
                                  nextMeetingLocation={thesis.nextMeetingLocation}
                                />
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                          )}

                          <td className="py-3.5 px-4 text-slate-700 leading-relaxed">
                            <p className="line-clamp-3">
                              {thesis.nextAction || "-"}
                            </p>
                          </td>

                          <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">
                            <div>{formatThaiDateTime(thesis.lastAdvisorUpdate)}</div>
                            {isInactiveStudent(
                              thesis.lastAdvisorUpdate,
                              thesis.status
                            ) && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0 text-[10px] font-semibold text-rose-700">
                                <ClockAlert className="h-2.5 w-2.5" />
                                เงียบ {getDaysSince(thesis.lastAdvisorUpdate)} วัน
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/students/${thesis.id}`}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                              >
                                เปิดดู
                              </Link>
                              {canManageThesisItem(thesis) && (
                                <Link
                                  href={`/advisor?student=${thesis.id}`}
                                  className="rounded-lg bg-indigo-600 px-2.5 py-1.5 font-semibold text-white hover:bg-indigo-700"
                                >
                                  ปรับ %
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
