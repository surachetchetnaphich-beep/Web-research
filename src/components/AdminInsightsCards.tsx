"use client";

import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Library,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type { AdminInsights, SiteBranding } from "@/types/thesis";

interface AdminInsightsCardsProps {
  insights: AdminInsights;
  branding: SiteBranding;
  onOpenAiSettings?: () => void;
}

export default function AdminInsightsCards({
  insights,
  branding,
  onOpenAiSettings,
}: AdminInsightsCardsProps) {
  const pdpaPercent =
    insights.totalUsers > 0
      ? Math.round((insights.pdpaAcceptedCount / insights.totalUsers) * 100)
      : 0;
  const pdpaPending = Math.max(
    0,
    insights.totalUsers - insights.pdpaAcceptedCount
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Card 1: PDPA Compliance */}
      <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            การรับทราบ PDPA (v{insights.pdpaPolicyVersion})
          </span>
          <Link
            href="/privacy"
            target="_blank"
            className="text-[11px] font-semibold text-indigo-600 hover:underline"
          >
            ดูประกาศ
          </Link>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold text-slate-900 tabular-nums">
            {insights.pdpaAcceptedCount}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              / {insights.totalUsers} บัญชี
            </span>
          </p>
          <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-700 tabular-nums">
            {pdpaPercent}%
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all"
            style={{ width: `${pdpaPercent}%` }}
          />
        </div>

        <p className="text-[11px] text-slate-500">
          {pdpaPending === 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              ทุกบัญชีรับทราบนโยบาย PDPA แล้ว
            </span>
          ) : (
            <>
              รอการเข้าสู่ระบบและยืนยัน PDPA อีก{" "}
              <strong className="text-amber-700">{pdpaPending} บัญชี</strong>
            </>
          )}
        </p>
      </div>

      {/* Card 2: AI Assistant Usage */}
      <div className="rounded-2xl border border-violet-200/80 bg-white p-4 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-950">
            <Bot className="h-4 w-4 text-violet-600" />
            สถิติการใช้ Thesis AI Assistant
          </span>
          <span
            className={`rounded-full border px-2 py-0 text-[10px] font-bold ${
              branding.aiAgentEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {branding.aiAgentEnabled ? "เปิดใช้งาน" : "ปิดอยู่"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <div className="rounded-xl bg-violet-50/70 border border-violet-100 px-2.5 py-2 text-center">
            <p className="text-lg font-extrabold text-violet-900 tabular-nums">
              {insights.aiMessagesToday}
            </p>
            <p className="text-[10px] font-medium text-slate-500">คำถามวันนี้</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-2 text-center">
            <p className="text-lg font-extrabold text-slate-800 tabular-nums">
              {insights.aiMessages7Days}
            </p>
            <p className="text-[10px] font-medium text-slate-500">7 วันล่าสุด</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-2 text-center">
            <p className="text-lg font-extrabold text-slate-800 tabular-nums">
              {insights.aiActiveUsers7Days}
            </p>
            <p className="text-[10px] font-medium text-slate-500">ผู้ใช้ (7 วัน)</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            โควต้า:{" "}
            <strong className="text-slate-700">
              {branding.aiAgentDailyLimit > 0
                ? `${branding.aiAgentDailyLimit} ครั้ง/คน/วัน`
                : "ไม่จำกัด"}
            </strong>
          </span>
          {onOpenAiSettings && (
            <button
              type="button"
              onClick={onOpenAiSettings}
              className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline"
            >
              <SlidersHorizontal className="h-3 w-3" />
              ตั้งค่า AI
            </button>
          )}
        </div>
      </div>

      {/* Card 3: Library & Revision Checklist Pulse */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
            <Library className="h-4 w-4 text-emerald-600" />
            ห้องสมุดวิจัย &amp; รายการแก้ไขค้างส่ง
          </span>
          <Link
            href="/library?tab=shared"
            className="text-[11px] font-semibold text-emerald-700 hover:underline"
          >
            เปิดห้องสมุด
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2">
            <p className="text-lg font-extrabold text-emerald-900 tabular-nums">
              {insights.sharedLibraryItems}
              <span className="text-xs font-medium text-slate-500">
                {" "}
                / {insights.totalLibraryItems}
              </span>
            </p>
            <p className="text-[10px] font-medium text-slate-600">
              เอกสารแชร์ส่วนกลาง / ทั้งหมด
            </p>
          </div>
          <div className="rounded-xl bg-amber-50/70 border border-amber-100 px-3 py-2">
            <p className="text-lg font-extrabold text-amber-900 tabular-nums flex items-center gap-1">
              <ClipboardCheck className="h-4 w-4 text-amber-600 shrink-0" />
              {insights.openRevisionTasks}
            </p>
            <p className="text-[10px] font-medium text-slate-600">
              รายการแก้ไขรอทำ/รอตรวจ
            </p>
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          คำถาม AI สะสมในระบบทั้งหมด{" "}
          <strong className="text-slate-700 tabular-nums">
            {insights.aiMessagesTotal.toLocaleString("th-TH")}
          </strong>{" "}
          ครั้ง
        </p>
      </div>
    </div>
  );
}
