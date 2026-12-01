"use client";

import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  Link2,
  Megaphone,
  Pin,
  Plus,
} from "lucide-react";
import type { AnnouncementItem, AuthUser } from "@/types/thesis";
import { ANNOUNCEMENT_CATEGORIES } from "@/components/AnnouncementsClient";
import { formatThaiDate, getTargetDegreeMeta } from "@/lib/thesis-utils";

interface DashboardAnnouncementsProps {
  user: AuthUser;
  announcements: AnnouncementItem[];
}

export default function DashboardAnnouncements({
  user,
  announcements,
}: DashboardAnnouncementsProps) {
  const canPost =
    user.role === "ADMIN" ||
    user.role === "ADVISOR" ||
    user.role === "CO_ADVISOR";

  const previewItems = announcements.slice(0, 4);

  return (
    <section className="rounded-2xl border border-indigo-200/70 bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Megaphone className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              ข่าวสารประชาสัมพันธ์ & ลิงก์สำหรับนักศึกษา
            </h2>
            <p className="text-xs text-slate-500">
              ประกาศสำคัญ แบบฟอร์ม เอกสาร และ URL ใช้งานที่อาจารย์และผู้ดูแลระบบแชร์ไว้
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canPost && (
            <Link
              href="/announcements"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              จัดการ / เพิ่ม URL
            </Link>
          )}
          <Link
            href="/announcements"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
          >
            ดูทั้งหมด ({announcements.length})
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {previewItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>ยังไม่มีข่าวสารประชาสัมพันธ์หรือลิงก์ URL ในขณะนี้</span>
          {canPost && (
            <Link
              href="/announcements"
              className="font-semibold text-indigo-600 hover:underline"
            >
              + เพิ่มข่าวสารหรือลิงก์แรก
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {previewItems.map((item) => {
            const cat =
              ANNOUNCEMENT_CATEGORIES[item.category] ||
              ANNOUNCEMENT_CATEGORIES.ANNOUNCEMENT;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                  item.isPinned
                    ? "border-indigo-200 bg-indigo-50/30"
                    : "border-slate-200/80 bg-slate-50/50"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.isPinned && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600 px-2 py-0 text-[10px] font-semibold text-white">
                        <Pin className="h-2.5 w-2.5" />
                        ปักหมุด
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2 py-0 text-[10px] font-semibold ${cat.badgeClass}`}
                    >
                      {cat.label}
                    </span>
                    {canPost && (
                      <span
                        className={`rounded-full border px-2 py-0 text-[10px] font-semibold ${
                          getTargetDegreeMeta(item.targetDegree).badgeClass
                        }`}
                      >
                        {getTargetDegreeMeta(item.targetDegree).label}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400 ml-auto">
                      {formatThaiDate(item.createdAt)}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-slate-900 line-clamp-1">
                    {item.title}
                  </p>
                  {item.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-400 truncate">
                    โดย {item.author.name}
                  </span>

                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shrink-0"
                    >
                      <Link2 className="h-3 w-3" />
                      {item.urlLabel || "เปิดลิงก์"}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
