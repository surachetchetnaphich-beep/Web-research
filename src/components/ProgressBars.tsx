"use client";

import {
  CHAPTER_LABELS,
  ChapterProgress,
  getProgressColor,
  getProgressTextColor,
} from "@/lib/thesis-utils";

interface ChapterProgressGridProps {
  progress: ChapterProgress;
  detailed?: boolean;
}

export function ChapterProgressBars({
  progress,
  detailed = false,
}: ChapterProgressGridProps) {
  return (
    <div className={detailed ? "space-y-3" : "grid grid-cols-5 gap-2"}>
      {CHAPTER_LABELS.map((ch) => {
        const val = progress[ch.key] ?? 0;
        const barColor = getProgressColor(val);
        const textColor = getProgressTextColor(val);

        if (detailed) {
          return (
            <div key={ch.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="font-medium text-slate-700">{ch.full}</span>
                <span className={`font-bold tabular-nums ${textColor}`}>
                  {val}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${val}%` }}
                />
              </div>
            </div>
          );
        }

        return (
          <div
            key={ch.key}
            className="rounded-lg border border-slate-100 bg-slate-50/80 p-2"
            title={`${ch.full}: ${val}%`}
          >
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-slate-500">{ch.short}</span>
              <span className={`font-bold tabular-nums ${textColor}`}>
                {val}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${val}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function OverallProgressBadge({ value }: { value: number }) {
  const colorClass =
    value >= 80
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : value >= 50
      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
      : value >= 25
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-rose-50 text-rose-700 border-rose-200";

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold tabular-nums ${colorClass}`}
    >
      <span className="text-lg leading-none">{value}%</span>
      <span className="text-[10px] font-medium opacity-80">เฉลี่ยรวม</span>
    </div>
  );
}
