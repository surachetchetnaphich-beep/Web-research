"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { MeetingNoteItem } from "@/types/thesis";
import { formatThaiDate, formatThaiDateTime } from "@/lib/thesis-utils";

interface ProgressTrendChartProps {
  meetingNotes: MeetingNoteItem[];
  currentAverage: number;
  lastAdvisorUpdate: string;
}

interface TrendPoint {
  id: string;
  label: string;
  shortDate: string;
  fullDate: string;
  value: number;
  note?: string;
  meetingType?: string | null;
  isCurrent?: boolean;
}

export default function ProgressTrendChart({
  meetingNotes,
  currentAverage,
  lastAdvisorUpdate,
}: ProgressTrendChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const points = useMemo<TrendPoint[]>(() => {
    const sorted = [...meetingNotes].sort(
      (a, b) =>
        new Date(a.meetingDate).getTime() - new Date(b.meetingDate).getTime()
    );

    const list: TrendPoint[] = sorted.map((mn, i) => ({
      id: mn.id,
      label: `ครั้งที่ ${i + 1}`,
      shortDate: formatThaiDate(mn.meetingDate),
      fullDate: formatThaiDateTime(mn.meetingDate),
      value: Math.max(0, Math.min(100, mn.snapshotAvg)),
      note: mn.summary,
      meetingType: mn.meetingType,
    }));

    const latest = list[list.length - 1];
    const currentVal = Math.max(0, Math.min(100, currentAverage));

    if (list.length === 0) {
      // Show baseline -> current so students immediately see their growth curve
      return [
        {
          id: "start",
          label: "เริ่มต้น",
          shortDate: "เริ่มต้น",
          fullDate: "จุดเริ่มต้นวิทยานิพนธ์",
          value: 0,
        },
        {
          id: "current",
          label: "ปัจจุบัน",
          shortDate: formatThaiDate(lastAdvisorUpdate),
          fullDate: formatThaiDateTime(lastAdvisorUpdate),
          value: currentVal,
          note: "ความคืบหน้าเฉลี่ยล่าสุดในระบบ",
          isCurrent: true,
        },
      ];
    }

    const latestTime = new Date(
      sorted[sorted.length - 1].meetingDate
    ).getTime();
    const updateTime = new Date(lastAdvisorUpdate).getTime();

    if (
      latest.value !== currentVal ||
      (!Number.isNaN(updateTime) && updateTime - latestTime > 60 * 60 * 1000)
    ) {
      list.push({
        id: "current",
        label: "ปัจจุบัน",
        shortDate: formatThaiDate(lastAdvisorUpdate),
        fullDate: formatThaiDateTime(lastAdvisorUpdate),
        value: currentVal,
        note: "ความคืบหน้าเฉลี่ยล่าสุดในระบบ",
        isCurrent: true,
      });
    } else {
      list[list.length - 1] = { ...latest, isCurrent: true };
    }

    // If still only 1 point, prepend a 0% baseline so a trend line is drawn cleanly
    if (list.length === 1) {
      list.unshift({
        id: "start",
        label: "เริ่มต้น",
        shortDate: "เริ่มต้น",
        fullDate: "จุดเริ่มต้นวิทยานิพนธ์",
        value: 0,
      });
    }

    return list;
  }, [meetingNotes, currentAverage, lastAdvisorUpdate]);

  const width = 620;
  const height = 210;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (points.length - 1)) * chartW;
    const y = padTop + chartH - (pt.value / 100) * chartH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padTop + chartH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + chartH).toFixed(
          1
        )} Z`
      : "";

  const prevPoint =
    coords.length >= 2 ? coords[coords.length - 2] : coords[0];
  const lastPoint = coords[coords.length - 1];
  const delta = lastPoint && prevPoint ? lastPoint.value - prevPoint.value : 0;

  const selectedPoint =
    activeIdx !== null && coords[activeIdx]
      ? coords[activeIdx]
      : coords[coords.length - 1];

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            กราฟพัฒนาการความคืบหน้า (Progress Trend)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {meetingNotes.length > 0
              ? `อ้างอิงจากบันทึกการเข้าพบอาจารย์ ${meetingNotes.length} ครั้ง และความคืบหน้าล่าสุด (คลิกหรือวางเมาส์ที่จุดเพื่อดูรายละเอียด)`
              : "แสดงแนวโน้มเทียบจากจุดเริ่มต้นจนถึงความคืบหน้าปัจจุบัน (จะมีจุดเพิ่มอัตโนมัติทุกครั้งที่อาจารย์บันทึกการเข้าพบ)"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-700 tabular-nums">
            ปัจจุบัน {currentAverage}%
          </span>
          {delta > 0 ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700 tabular-nums">
              <ArrowUpRight className="h-3.5 w-3.5" />+{delta}% จากจุดก่อนหน้า
            </span>
          ) : delta < 0 ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-bold text-rose-700 tabular-nums">
              <TrendingDown className="h-3.5 w-3.5" />
              {delta}% จากจุดก่อนหน้า
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              <Minus className="h-3 w-3" />
              คงที่
            </span>
          )}
        </div>
      </div>

      {/* Responsive SVG Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[320px] h-auto select-none"
          role="img"
          aria-label="กราฟเส้นพัฒนาการความคืบหน้าวิทยานิพนธ์"
        >
          <defs>
            <linearGradient
              id="thesisProgressAreaGrad"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Y gridlines & labels */}
          {yTicks.map((tick) => {
            const y = padTop + chartH - (tick / 100) * chartH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#94a3b8"
                  strokeOpacity={tick === 0 ? 0.45 : 0.22}
                  strokeDasharray={tick === 0 ? undefined : "4 4"}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748b"
                  className="tabular-nums"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Area Fill */}
          {areaPath && (
            <path d={areaPath} fill="url(#thesisProgressAreaGrad)" />
          )}

          {/* Trend Line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#4f46e5"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points & X-axis Labels */}
          {coords.map((pt, idx) => {
            const isSelected = selectedPoint?.id === pt.id;
            const showXLabel =
              coords.length <= 7 ||
              idx === 0 ||
              idx === coords.length - 1 ||
              idx % Math.ceil(coords.length / 6) === 0;

            return (
              <g
                key={pt.id}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
              >
                {/* Invisible larger hit target */}
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />

                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="9"
                    fill="#4f46e5"
                    fillOpacity="0.18"
                  />
                )}

                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? "5.5" : "4.2"}
                  fill={pt.isCurrent ? "#10b981" : "#4f46e5"}
                  stroke="#ffffff"
                  strokeWidth="2"
                />

                {/* Value label above point */}
                <text
                  x={pt.x}
                  y={Math.max(12, pt.y - 10)}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill={pt.isCurrent ? "#059669" : "#4338ca"}
                >
                  {pt.value}%
                </text>

                {showXLabel && (
                  <text
                    x={pt.x}
                    y={height - 12}
                    textAnchor={
                      idx === 0
                        ? "start"
                        : idx === coords.length - 1
                        ? "end"
                        : "middle"
                    }
                    fontSize="10"
                    fill="#64748b"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Point Detail Strip */}
      {selectedPoint && (
        <div className="rounded-xl border border-indigo-100 bg-slate-50/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900">
                {selectedPoint.label}
              </span>
              <span className="rounded-full bg-indigo-100 px-2 py-0 text-[11px] font-bold text-indigo-700 tabular-nums">
                {selectedPoint.value}%
              </span>
              {selectedPoint.meetingType && (
                <span className="rounded-full bg-slate-200/80 px-2 py-0 text-[10px] font-semibold text-slate-700">
                  {selectedPoint.meetingType === "ONLINE"
                    ? "Online"
                    : "In-Class"}
                </span>
              )}
              <span className="text-[11px] text-slate-500">
                {selectedPoint.fullDate}
              </span>
            </div>
            {selectedPoint.note && (
              <p className="text-slate-600 line-clamp-2">{selectedPoint.note}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
