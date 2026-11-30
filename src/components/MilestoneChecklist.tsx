"use client";

import { CheckCircle2, Circle } from "lucide-react";
import type { MilestoneDefinition, ThesisMilestones } from "@/types/thesis";
import {
  countCompletedMilestones,
  DEFAULT_MILESTONE_ITEMS,
  extractMilestoneState,
} from "@/lib/thesis-utils";

interface MilestoneChecklistProps {
  milestones: ThesisMilestones;
  definitions?: MilestoneDefinition[];
  compact?: boolean;
}

export default function MilestoneChecklist({
  milestones,
  definitions = DEFAULT_MILESTONE_ITEMS,
  compact = false,
}: MilestoneChecklistProps) {
  const state = extractMilestoneState(milestones);
  const doneCount = countCompletedMilestones(milestones, definitions);

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="font-semibold text-slate-700">
            เกณฑ์สำเร็จการศึกษา (Milestones)
          </span>
          <span className="font-bold text-emerald-700 tabular-nums">
            ผ่านแล้ว {doneCount}/{definitions.length}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {definitions.map((item) => {
            const done = Boolean(state[item.key]);
            return (
              <span
                key={item.key}
                title={item.full}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                  done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" />
                ) : (
                  <Circle className="h-2.5 w-2.5 text-slate-300" />
                )}
                {item.short}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">
          ความคืบหน้าเกณฑ์สำเร็จการศึกษาระดับปริญญาโท
        </span>
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700 tabular-nums">
          ผ่านแล้ว {doneCount} / {definitions.length} ขั้นตอน
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {definitions.map((item) => {
          const done = Boolean(state[item.key]);
          return (
            <div
              key={item.key}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm ${
                done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 font-semibold"
                  : "border-slate-200 bg-slate-50/60 text-slate-500"
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-slate-300 shrink-0" />
              )}
              <span>{item.full}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
