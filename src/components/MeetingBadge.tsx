"use client";

import {
  Building2,
  CalendarClock,
  CalendarPlus,
  Download,
  ExternalLink,
  MapPin,
  Video,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  downloadMeetingIcs,
  formatThaiDateTime,
  getMeetingTypeMeta,
  isHttpUrl,
} from "@/lib/thesis-utils";

interface MeetingAppointmentBoxProps {
  studentName?: string;
  titleTh?: string;
  nextAction?: string | null;
  nextMeetingAt?: string | null;
  nextMeetingType?: string | null;
  nextMeetingLocation?: string | null;
  compact?: boolean;
}

export default function MeetingAppointmentBox({
  studentName,
  titleTh,
  nextAction,
  nextMeetingAt,
  nextMeetingType,
  nextMeetingLocation,
  compact = false,
}: MeetingAppointmentBoxProps) {
  if (!nextMeetingAt && !nextMeetingType && !nextMeetingLocation) {
    return null;
  }

  const isOnline = nextMeetingType === "ONLINE";
  const typeMeta = getMeetingTypeMeta(nextMeetingType);
  const locationIsLink = isHttpUrl(nextMeetingLocation);
  const gcalUrl = nextMeetingAt
    ? buildGoogleCalendarUrl({
        studentName,
        titleTh,
        nextMeetingAt,
        nextMeetingType,
        nextMeetingLocation,
        nextAction,
      })
    : null;

  if (compact) {
    return (
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
          >
            {isOnline ? (
              <Video className="h-2.5 w-2.5" />
            ) : (
              <Building2 className="h-2.5 w-2.5" />
            )}
            {typeMeta.label}
          </span>
        </div>
        {nextMeetingAt && (
          <p className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">
            {formatThaiDateTime(nextMeetingAt)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {nextMeetingLocation &&
            (locationIsLink ? (
              <a
                href={nextMeetingLocation}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:underline"
              >
                เข้าประชุม
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ) : (
              <p className="text-[11px] text-slate-500 line-clamp-1">
                {nextMeetingLocation}
              </p>
            ))}
          {gcalUrl && (
            <>
              <a
                href={gcalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:underline"
                title="เพิ่มลง Google Calendar"
              >
                <CalendarPlus className="h-3 w-3" />
                Google
              </a>
              <button
                type="button"
                onClick={() =>
                  nextMeetingAt &&
                  downloadMeetingIcs({
                    studentName,
                    titleTh,
                    nextMeetingAt,
                    nextMeetingType,
                    nextMeetingLocation,
                    nextAction,
                  })
                }
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-600 hover:text-indigo-600 hover:underline"
                title="ดาวน์โหลดไฟล์ .ics สำหรับ Apple Calendar / Outlook"
              >
                <Download className="h-3 w-3" />
                .ics
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border p-3.5 ${
        isOnline
          ? "border-violet-200/90 bg-violet-50/60"
          : "border-emerald-200/90 bg-emerald-50/60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <CalendarClock
            className={`h-4 w-4 ${
              isOnline ? "text-violet-700" : "text-emerald-700"
            }`}
          />
          วันนัดพบอาจารย์ครั้งถัดไป (Next Meeting)
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typeMeta.badgeClass}`}
        >
          {isOnline ? (
            <Video className="h-3 w-3" />
          ) : (
            <Building2 className="h-3 w-3" />
          )}
          {isOnline ? "Online Meeting" : "In-Class (พบในห้องเรียน)"}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          {nextMeetingAt && (
            <p className="text-sm font-bold text-slate-900">
              {formatThaiDateTime(nextMeetingAt)}
            </p>
          )}
          {nextMeetingLocation && !locationIsLink && (
            <p className="inline-flex items-center gap-1 text-xs text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              {nextMeetingLocation}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {gcalUrl && (
            <>
              <a
                href={gcalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-indigo-600" />
                + Google Calendar
              </a>
              <button
                type="button"
                onClick={() =>
                  nextMeetingAt &&
                  downloadMeetingIcs({
                    studentName,
                    titleTh,
                    nextMeetingAt,
                    nextMeetingType,
                    nextMeetingLocation,
                    nextAction,
                  })
                }
                title="ดาวน์โหลดไฟล์ปฏิทิน .ics สำหรับ Apple Calendar (iPhone/Mac) หรือ Outlook (พร้อมแจ้งเตือนล่วงหน้า 30 นาที)"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                .ics (Apple / Outlook)
              </button>
            </>
          )}
          {nextMeetingLocation && locationIsLink && (
            <a
              href={nextMeetingLocation}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
            >
              <Video className="h-3.5 w-3.5" />
              เข้าห้องประชุม Online
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
