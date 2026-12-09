"use client";

import Link from "next/link";
import {
  Building2,
  CalendarClock,
  CalendarPlus,
  Download,
  ExternalLink,
  MapPin,
  Video,
} from "lucide-react";
import type { ThesisItem } from "@/types/thesis";
import {
  buildGoogleCalendarUrl,
  downloadMeetingIcs,
  formatThaiDateTime,
  getMeetingTypeMeta,
  isHttpUrl,
} from "@/lib/thesis-utils";

export default function UpcomingMeetingsStrip({
  theses,
}: {
  theses: ThesisItem[];
}) {
  const scheduled = theses
    .filter((t) => Boolean(t.nextMeetingAt))
    .sort(
      (a, b) =>
        new Date(a.nextMeetingAt!).getTime() -
        new Date(b.nextMeetingAt!).getTime()
    );

  if (scheduled.length === 0) return null;

  return (
    <section className="rounded-2xl border border-emerald-200/80 bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CalendarClock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              ตารางนัดหมายพบอาจารย์ที่กำลังจะมาถึง ({scheduled.length} นัดหมาย)
            </h2>
            <p className="text-xs text-slate-500">
              เรียงตามวันเวลาที่ใกล้ที่สุด — กดเข้าประชุม Online หรือบันทึกแจ้งเตือนลง Google Calendar ได้ทันที
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {scheduled.map((t) => {
          const isOnline = t.nextMeetingType === "ONLINE";
          const meta = getMeetingTypeMeta(t.nextMeetingType);
          const isLink = isHttpUrl(t.nextMeetingLocation);
          const gcalUrl = buildGoogleCalendarUrl({
            studentName: t.student.name,
            titleTh: t.titleTh,
            nextMeetingAt: t.nextMeetingAt!,
            nextMeetingType: t.nextMeetingType,
            nextMeetingLocation: t.nextMeetingLocation,
            nextAction: t.nextAction,
          });

          return (
            <div
              key={t.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                isOnline
                  ? "border-violet-200/80 bg-violet-50/40"
                  : "border-emerald-200/80 bg-emerald-50/40"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {formatThaiDateTime(t.nextMeetingAt!)}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                  >
                    {isOnline ? (
                      <Video className="h-2.5 w-2.5" />
                    ) : (
                      <Building2 className="h-2.5 w-2.5" />
                    )}
                    {meta.label}
                  </span>
                </div>

                <Link
                  href={`/students/${t.id}`}
                  className="block text-sm font-bold text-indigo-900 hover:text-indigo-700 truncate"
                >
                  {t.student.name}
                </Link>
                <p className="text-xs text-slate-600 line-clamp-1">
                  {t.titleTh}
                </p>

                {t.nextMeetingLocation && !isLink && (
                  <p className="inline-flex items-center gap-1 text-xs text-slate-700">
                    <MapPin className="h-3 w-3 text-emerald-700 shrink-0" />
                    <span className="truncate">{t.nextMeetingLocation}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <a
                  href={gcalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                >
                  <CalendarPlus className="h-3 w-3 text-indigo-600" />
                  + Google
                </a>
                <button
                  type="button"
                  onClick={() =>
                    downloadMeetingIcs({
                      studentName: t.student.name,
                      titleTh: t.titleTh,
                      nextMeetingAt: t.nextMeetingAt!,
                      nextMeetingType: t.nextMeetingType,
                      nextMeetingLocation: t.nextMeetingLocation,
                      nextAction: t.nextAction,
                    })
                  }
                  title="ดาวน์โหลดไฟล์ .ics สำหรับ Apple Calendar / Outlook"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                >
                  <Download className="h-3 w-3 text-slate-500" />
                  .ics
                </button>

                {t.nextMeetingLocation && isLink && (
                  <a
                    href={t.nextMeetingLocation}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
                  >
                    <Video className="h-3 w-3" />
                    เข้าประชุม
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
