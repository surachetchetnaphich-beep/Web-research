"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  ExternalLink,
  Globe,
  Library,
  Plus,
} from "lucide-react";
import type { AuthUser, ResearchLibraryItemDto } from "@/types/thesis";
import {
  getUrlHostname,
  LIBRARY_CATEGORY_META,
} from "@/lib/library-utils";
import {
  formatRelativeThaiTime,
  getDegreeMeta,
} from "@/lib/thesis-utils";
import UserAvatar from "@/components/UserAvatar";

interface DashboardSharedLibraryProps {
  user: AuthUser;
  items: ResearchLibraryItemDto[];
  degreeTab?: "ALL" | "MASTER" | "DOCTORAL";
}

export default function DashboardSharedLibrary({
  user,
  items,
  degreeTab = "ALL",
}: DashboardSharedLibraryProps) {
  const isStudent = user.role === "STUDENT";

  const visibleItems = items
    .filter((item) => {
      if (isStudent || degreeTab === "ALL") return true;
      if (degreeTab === "MASTER") return item.shareToMaster;
      if (degreeTab === "DOCTORAL") return item.shareToDoctoral;
      return true;
    })
    .slice(0, 6);

  return (
    <section className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/40 via-white to-white p-4 sm:p-5 shadow-sm space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Library className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                ห้องสมุดวิจัยส่วนกลาง (ลิงก์งานวิจัยที่แบ่งปันในระบบ)
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <Globe className="h-2.5 w-2.5" />
                {visibleItems.length > 0
                  ? `${visibleItems.length} รายการล่าสุด`
                  : "พร้อมแบ่งปัน"}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {isStudent
                ? "ลิงก์บทความและแหล่งวิจัยที่เพื่อนหรืออาจารย์เปิดแชร์ให้หลักสูตรของคุณ — คุณสามารถเก็บคลังส่วนตัวและเลือกแชร์เข้าส่วนกลางได้ทันที"
                : "ลิงก์งานวิจัยที่นักศึกษาและอาจารย์เปิดแบ่งปันเข้าสู่ส่วนกลางของระบบ"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            ห้องสมุดฉัน / แชร์ลิงก์
          </Link>
          <Link
            href="/library?tab=shared"
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
          >
            ดูส่วนกลางทั้งหมด
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-emerald-200 bg-white/80 px-4 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <BookMarked className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              ยังไม่มีลิงก์งานวิจัยที่เปิดแชร์ในส่วนกลาง — เริ่มเก็บลิงก์วิจัยในห้องสมุดส่วนตัวของคุณ แล้วติ๊กแชร์ให้ ป.โท / ป.เอก เพื่อแสดงที่นี่ได้ทันที
            </span>
          </div>
          <Link
            href="/library"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 shrink-0"
          >
            ไปที่ห้องสมุดวิจัย
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleItems.map((item) => {
            const catMeta = LIBRARY_CATEGORY_META[item.category];
            const ownerDeg =
              item.owner.role === "STUDENT"
                ? getDegreeMeta(item.owner.degreeLevel)
                : null;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200/80 bg-white p-3.5 flex flex-col justify-between gap-2.5 hover:border-emerald-300 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0 text-[10px] font-bold ${catMeta.badgeClass}`}
                    >
                      {catMeta.short}
                    </span>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0 text-[9px] font-bold text-emerald-700">
                      {item.shareToMaster && item.shareToDoctoral
                        ? "ป.โท & ป.เอก"
                        : item.shareToMaster
                        ? "ป.โท"
                        : "ป.เอก"}
                    </span>
                  </div>

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-start gap-1 text-xs sm:text-sm font-bold text-slate-900 hover:text-indigo-700 line-clamp-2 leading-snug"
                  >
                    <span>{item.title}</span>
                    <ExternalLink className="h-3 w-3 mt-0.5 shrink-0 text-slate-400 group-hover:text-indigo-600" />
                  </a>

                  {item.summary ? (
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {item.summary}
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 truncate">
                      {item.authorsYear || getUrlHostname(item.url)}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <UserAvatar
                      name={item.owner.name}
                      avatarUrl={item.owner.avatarUrl}
                      role={item.owner.role}
                      degreeLevel={item.owner.degreeLevel}
                      size="xs"
                    />
                    <span className="text-[11px] font-medium text-slate-600 truncate">
                      {item.owner.name}
                    </span>
                    {ownerDeg && (
                      <span
                        className={`rounded-full border px-1 py-0 text-[9px] font-semibold shrink-0 ${ownerDeg.badgeClass}`}
                      >
                        {ownerDeg.short}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {formatRelativeThaiTime(item.sharedAt || item.updatedAt)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
