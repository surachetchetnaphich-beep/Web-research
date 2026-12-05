"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  GraduationCap,
  Trophy,
} from "lucide-react";
import type {
  AuthUser,
  LoginActivityStats,
  TopActiveStudentItem,
} from "@/types/thesis";
import {
  formatRelativeThaiTime,
  formatThaiDateTime,
  getDegreeMeta,
  getLatestActivityTime,
  isUserOnline,
} from "@/lib/thesis-utils";

interface LoginActivitySummaryProps {
  user: AuthUser;
  stats: LoginActivityStats;
  degreeTab: "ALL" | "MASTER" | "DOCTORAL";
}

const RANK_STYLES = [
  {
    badge: "bg-amber-400 text-amber-950 ring-2 ring-amber-200",
    miniBadge: "bg-amber-400 text-amber-950",
    card: "border-amber-200/90 bg-gradient-to-r from-amber-50/70 to-white",
    countPill: "bg-amber-100 text-amber-900 border-amber-200",
    label: "อันดับ 1",
  },
  {
    badge: "bg-slate-300 text-slate-800 ring-2 ring-slate-200",
    miniBadge: "bg-slate-300 text-slate-800",
    card: "border-slate-200 bg-gradient-to-r from-slate-50/80 to-white",
    countPill: "bg-slate-100 text-slate-800 border-slate-200",
    label: "อันดับ 2",
  },
  {
    badge: "bg-orange-300 text-orange-950 ring-2 ring-orange-200",
    miniBadge: "bg-orange-300 text-orange-950",
    card: "border-orange-200/80 bg-gradient-to-r from-orange-50/60 to-white",
    countPill: "bg-orange-100 text-orange-900 border-orange-200",
    label: "อันดับ 3",
  },
];

export default function LoginActivitySummary({
  user,
  stats,
  degreeTab,
}: LoginActivitySummaryProps) {
  const [expanded, setExpanded] = useState(false);
  const isStudent = user.role === "STUDENT";

  // Select Top 3 list:
  // - Students strictly see their own degree cohort (already server-isolated)
  // - Faculty/Admin switch dynamically with degreeTab (ALL / MASTER / DOCTORAL)
  let topStudents: TopActiveStudentItem[];
  let topScopeLabel: string;

  if (isStudent) {
    const myDeg = user.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
    topStudents =
      myDeg === "DOCTORAL" ? stats.topStudentsDoctoral : stats.topStudentsMaster;
    topScopeLabel =
      myDeg === "DOCTORAL" ? "เฉพาะกลุ่ม ป.เอก" : "เฉพาะกลุ่ม ป.โท";
  } else if (degreeTab === "MASTER") {
    topStudents = stats.topStudentsMaster;
    topScopeLabel = "กลุ่ม ป.โท";
  } else if (degreeTab === "DOCTORAL") {
    topStudents = stats.topStudentsDoctoral;
    topScopeLabel = "กลุ่ม ป.เอก";
  } else {
    topStudents = stats.topStudentsAll;
    topScopeLabel = "รวม ป.โท & ป.เอก";
  }

  const masterPercent =
    stats.combinedTotalLogins > 0
      ? Math.round((stats.masterTotalLogins / stats.combinedTotalLogins) * 100)
      : 50;
  const doctoralPercent =
    stats.combinedTotalLogins > 0 ? 100 - masterPercent : 50;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
      {/* Compact 1-Line Summary Bar (Default) */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Left: Combined Login Counts (Master + Doctoral together) */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
            <Activity className="h-3.5 w-3.5 text-indigo-600" />
            Login สะสม:
          </span>
          <div className="inline-flex flex-wrap items-center gap-1.5 tabular-nums">
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
              ป.โท {stats.masterTotalLogins.toLocaleString("th-TH")}
            </span>
            <span className="rounded-full border border-fuchsia-200 bg-fuchsia-50 px-2 py-0.5 text-[11px] font-bold text-fuchsia-800">
              ป.เอก {stats.doctoralTotalLogins.toLocaleString("th-TH")}
            </span>
            <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              รวม {stats.combinedTotalLogins.toLocaleString("th-TH")} ครั้ง
            </span>
          </div>
        </div>

        {/* Middle: Inline Top 3 Active Students Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
          <span className="inline-flex items-center gap-1 font-bold text-amber-800 shrink-0">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Top 3:
          </span>
          {topStudents.length === 0 ? (
            <span className="text-[11px] text-slate-400">ยังไม่มีสถิติ</span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {topStudents.map((s, idx) => {
                const rank = RANK_STYLES[idx] || RANK_STYLES[2];
                const online = isUserOnline(s.lastActiveAt);
                const pill = (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 pl-1 pr-2 py-0.5 text-[11px] font-semibold text-slate-800 transition-colors ${
                      s.thesisId
                        ? "hover:border-indigo-300 hover:bg-indigo-50/60"
                        : ""
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-extrabold ${rank.miniBadge}`}
                    >
                      {idx + 1}
                    </span>
                    {online && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0"
                        title="กำลังออนไลน์"
                      />
                    )}
                    <span className="max-w-[110px] truncate">{s.name}</span>
                    <span className="text-[10px] font-bold text-indigo-700 tabular-nums">
                      ({s.loginCount})
                    </span>
                  </span>
                );

                return s.thesisId ? (
                  <Link key={s.id} href={`/students/${s.thesisId}`}>
                    {pill}
                  </Link>
                ) : (
                  <span key={s.id}>{pill}</span>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Expand / Collapse Button */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 transition-colors shrink-0 ml-auto lg:ml-0"
        >
          {expanded ? (
            <>
              ย่อแถบ
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              รายละเอียด
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Expanded Full Breakdown Panel */}
      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/40 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Detailed Cumulative Login Proportion */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-white p-4 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-slate-900">
                สัดส่วนจำนวนสะสม Login นักศึกษา (ป.โท & ป.เอก)
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {stats.combinedTotalLogins.toLocaleString("th-TH")}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  ครั้งสะสมรวมทั้ง 2 หลักสูตร
                </span>
              </div>

              <div className="mt-3">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  {stats.combinedTotalLogins > 0 ? (
                    <>
                      <div
                        className="bg-sky-500 transition-all"
                        style={{ width: `${masterPercent}%` }}
                        title={`ป.โท ${stats.masterTotalLogins} ครั้ง (${masterPercent}%)`}
                      />
                      <div
                        className="bg-fuchsia-600 transition-all"
                        style={{ width: `${doctoralPercent}%` }}
                        title={`ป.เอก ${stats.doctoralTotalLogins} ครั้ง (${doctoralPercent}%)`}
                      />
                    </>
                  ) : (
                    <div className="w-full bg-slate-200" />
                  )}
                </div>
                {stats.combinedTotalLogins > 0 && (
                  <div className="mt-1 flex items-center justify-between text-[11px] font-medium">
                    <span className="text-sky-700">ป.โท {masterPercent}%</span>
                    <span className="text-fuchsia-700">
                      ป.เอก {doctoralPercent}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-sky-200/80 bg-sky-50/60 p-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-900">
                    <GraduationCap className="h-3.5 w-3.5 text-sky-600" />
                    ป.โท
                  </span>
                  <span className="text-[10px] font-medium text-sky-700">
                    {stats.masterActiveStudents}/{stats.masterStudentCount} คน
                  </span>
                </div>
                <p className="mt-1 text-lg font-extrabold text-sky-900 tabular-nums">
                  {stats.masterTotalLogins.toLocaleString("th-TH")}{" "}
                  <span className="text-xs font-medium text-sky-700">ครั้ง</span>
                </p>
              </div>

              <div className="rounded-xl border border-fuchsia-200/80 bg-fuchsia-50/60 p-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-fuchsia-900">
                    <GraduationCap className="h-3.5 w-3.5 text-fuchsia-600" />
                    ป.เอก
                  </span>
                  <span className="text-[10px] font-medium text-fuchsia-700">
                    {stats.doctoralActiveStudents}/{stats.doctoralStudentCount}{" "}
                    คน
                  </span>
                </div>
                <p className="mt-1 text-lg font-extrabold text-fuchsia-900 tabular-nums">
                  {stats.doctoralTotalLogins.toLocaleString("th-TH")}{" "}
                  <span className="text-xs font-medium text-fuchsia-700">
                    ครั้ง
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Right: Detailed Top 3 Active Students */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200/80 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  3 อันดับนักศึกษาที่ยังใช้งานสะสมสูงสุด
                </h3>
                <p className="text-[11px] text-slate-500">
                  เฉพาะนักศึกษาที่กำลังทำวิจัยอยู่ · {topScopeLabel}
                </p>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                {topScopeLabel}
              </span>
            </div>

            {topStudents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-xs text-slate-500">
                ยังไม่มีข้อมูลสถิติการ Login สะสมของนักศึกษาในกลุ่มนี้
              </div>
            ) : (
              <div className="space-y-2">
                {topStudents.map((s, idx) => {
                  const rank = RANK_STYLES[idx] || RANK_STYLES[2];
                  const online = isUserOnline(s.lastActiveAt);
                  const degreeMeta = getDegreeMeta(s.degreeLevel);
                  const lastTime = getLatestActivityTime(
                    s.lastActiveAt,
                    s.lastLoginAt
                  );
                  const isMe = s.id === user.id;

                  const inner = (
                    <div
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition-all ${
                        rank.card
                      } ${
                        s.thesisId
                          ? "hover:border-indigo-300 hover:shadow-sm"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${rank.badge}`}
                          title={rank.label}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                              {s.name}
                            </span>
                            {isMe && (
                              <span className="rounded-full bg-indigo-100 px-1.5 py-0 text-[10px] font-semibold text-indigo-700">
                                คุณ
                              </span>
                            )}
                            {online && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0 text-[10px] font-semibold text-emerald-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                ออนไลน์
                              </span>
                            )}
                            {!isStudent && (
                              <span
                                className={`rounded-full border px-1.5 py-0 text-[10px] font-semibold ${degreeMeta.badgeClass}`}
                              >
                                {degreeMeta.short}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                            {s.studentCode && (
                              <span className="font-mono">{s.studentCode}</span>
                            )}
                            {lastTime && (
                              <span
                                className="inline-flex items-center gap-1 text-slate-400"
                                title={formatThaiDateTime(lastTime)}
                              >
                                <Clock className="h-2.5 w-2.5" />
                                ล่าสุด {formatRelativeThaiTime(lastTime)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-extrabold tabular-nums ${rank.countPill}`}
                        >
                          <Flame className="h-3 w-3" />
                          {s.loginCount.toLocaleString("th-TH")} ครั้ง
                        </span>
                        {s.thesisId && (
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 hidden sm:block" />
                        )}
                      </div>
                    </div>
                  );

                  return s.thesisId ? (
                    <Link
                      key={s.id}
                      href={`/students/${s.thesisId}`}
                      className="block"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div key={s.id}>{inner}</div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
