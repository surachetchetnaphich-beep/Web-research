"use client";

import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type { AiTokenMonitorStats, SiteBranding } from "@/types/thesis";
import { getRoleLabel } from "@/lib/auth-client";

interface AdminTokenMonitorPanelProps {
  monitor: AiTokenMonitorStats;
  branding: SiteBranding;
  onOpenAiSettings?: () => void;
}

const FEATURE_META: Record<
  "CHAT" | "EXTRACT_TASKS" | "REPORT_SUMMARY",
  { label: string; barClass: string }
> = {
  CHAT: { label: "ห้องแชต AI (/chat)", barClass: "bg-violet-600" },
  EXTRACT_TASKS: { label: "AI แตก Checklist", barClass: "bg-indigo-500" },
  REPORT_SUMMARY: { label: "AI ร่างสรุปรายงาน", barClass: "bg-emerald-500" },
};

function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("th-TH");
}

export default function AdminTokenMonitorPanel({
  monitor,
  branding,
  onOpenAiSettings,
}: AdminTokenMonitorPanelProps) {
  const dailyCap = branding.aiDailyTokenLimit ?? 0;
  const todayTotal = monitor.today.totalTokens;
  const capPercent =
    dailyCap > 0 ? Math.min(100, Math.round((todayTotal / dailyCap) * 100)) : 0;
  const capNear = dailyCap > 0 && capPercent >= 80 && capPercent < 100;
  const capReached = dailyCap > 0 && todayTotal >= dailyCap;

  const maxDailyTokens = Math.max(
    1,
    ...monitor.dailySeries7d.map((d) => d.totalTokens)
  );
  const total7dTokens = Math.max(1, monitor.last7Days.totalTokens);

  const avgPerReq7d =
    monitor.last7Days.requests > 0
      ? Math.round(monitor.last7Days.totalTokens / monitor.last7Days.requests)
      : 0;

  return (
    <section className="rounded-2xl border border-violet-200/80 bg-white p-5 shadow-sm space-y-5">
      {/* Header + Daily Cap Status */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900">
              <Activity className="h-4 w-4 text-violet-600" />
              AI Token Usage Monitor (ติดตามปริมาณ Token เพื่อบริหารโควต้า)
            </h2>
            {capReached && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                <AlertTriangle className="h-3 w-3" />
                ถึงเพดานรายวันแล้ว
              </span>
            )}
            {capNear && !capReached && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                <AlertTriangle className="h-3 w-3" />
                ใช้ไป {capPercent}% ของเพดานวันนี้
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            บันทึกอัตโนมัติจากทุกการเรียกใช้งาน AI (เก็บ Log ย้อนหลัง 90 วัน) · เฉลี่ย{" "}
            <strong className="text-slate-700 tabular-nums">
              {avgPerReq7d.toLocaleString("th-TH")}
            </strong>{" "}
            tokens/คำถาม (7 วันล่าสุด)
          </p>
        </div>

        {onOpenAiSettings && (
          <button
            type="button"
            onClick={onOpenAiSettings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            ตั้งเพดาน Token / โควต้า
          </button>
        )}
      </div>

      {/* System Daily Cap Progress Bar */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-800">
            เพดาน Token รายวันของทั้งระบบ (Daily System Token Cap)
          </span>
          <span className="font-bold tabular-nums text-slate-700">
            {dailyCap > 0 ? (
              <>
                {todayTotal.toLocaleString("th-TH")} /{" "}
                {dailyCap.toLocaleString("th-TH")} tokens ({capPercent}%)
              </>
            ) : (
              <span className="text-slate-500 font-semibold">
                ไม่จำกัดเพดาน (วันนี้ใช้ไป {todayTotal.toLocaleString("th-TH")}{" "}
                tokens)
              </span>
            )}
          </span>
        </div>
        {dailyCap > 0 && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                capReached
                  ? "bg-rose-600"
                  : capNear
                  ? "bg-amber-500"
                  : "bg-violet-600"
              }`}
              style={{ width: `${capPercent}%` }}
            />
          </div>
        )}
      </div>

      {/* 3 Period Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { title: "วันนี้ (เวลาไทย)", data: monitor.today, tone: "violet" },
          { title: "7 วันล่าสุด", data: monitor.last7Days, tone: "indigo" },
          { title: "30 วันล่าสุด", data: monitor.last30Days, tone: "slate" },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">{card.title}</span>
              <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                {card.data.requests.toLocaleString("th-TH")} ครั้ง
              </span>
            </div>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums">
              {formatCompactTokens(card.data.totalTokens)}{" "}
              <span className="text-xs font-medium text-slate-400">tokens</span>
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Input {formatCompactTokens(card.data.promptTokens)} · Output{" "}
              {formatCompactTokens(
                card.data.outputTokens + card.data.thoughtTokens
              )}
            </p>
          </div>
        ))}
      </div>

      {/* Bottom 2-Column Analytics: 7-Day Bar Chart + Feature Breakdown & Top Users */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
        {/* Left: 7-Day Bar Chart */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <BarChart3 className="h-3.5 w-3.5 text-violet-600" />
              แนวโน้มการใช้ Token รายวัน (7 วันล่าสุด)
            </h3>
            <span className="text-[10px] text-slate-400">
              สูงสุด {formatCompactTokens(maxDailyTokens)}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3">
            {monitor.dailySeries7d.map((day) => {
              const heightPct =
                day.totalTokens > 0
                  ? Math.max(8, Math.round((day.totalTokens / maxDailyTokens) * 100))
                  : 3;
              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                  title={`${day.label}: ${day.totalTokens.toLocaleString(
                    "th-TH"
                  )} tokens (${day.requests} ครั้ง)`}
                >
                  <span className="text-[9px] font-bold text-slate-500 tabular-nums">
                    {day.totalTokens > 0
                      ? formatCompactTokens(day.totalTokens)
                      : "0"}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[32px] rounded-t-md transition-all ${
                        day.totalTokens > 0
                          ? "bg-gradient-to-t from-violet-600 to-indigo-500"
                          : "bg-slate-200"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 truncate">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Feature Split + Top 5 Users */}
        <div className="lg:col-span-6 space-y-4">
          {/* Feature Breakdown */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-2.5">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Bot className="h-3.5 w-3.5 text-indigo-600" />
              สัดส่วน Token ตามฟีเจอร์ (7 วันล่าสุด)
            </h3>
            <div className="space-y-2">
              {monitor.byFeature7d.map((f) => {
                const meta = FEATURE_META[f.feature];
                const pct =
                  monitor.last7Days.totalTokens > 0
                    ? Math.round((f.totalTokens / total7dTokens) * 100)
                    : 0;
                return (
                  <div key={f.feature} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">
                        {meta.label}
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        {formatCompactTokens(f.totalTokens)} ({f.requests} ครั้ง ·{" "}
                        {pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${meta.barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top 5 Users (7 days) */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-2">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              ผู้ใช้งาน AI สูงสุด 5 อันดับ (7 วันล่าสุด)
            </h3>
            {monitor.topUsers7d.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                ยังไม่มีประวัติการใช้ Token ในช่วง 7 วันที่ผ่านมา
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70">
                {monitor.topUsers7d.map((u, idx) => (
                  <div
                    key={u.userId}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">
                          {u.name}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {getRoleLabel(u.role, u.degreeLevel)} · {u.requests}{" "}
                          ครั้ง
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-violet-800 tabular-nums shrink-0">
                      {formatCompactTokens(u.totalTokens)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
