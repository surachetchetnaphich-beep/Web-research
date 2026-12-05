"use client";

import { Plus, UserCheck, X } from "lucide-react";
import type { FacultyBrief } from "@/types/thesis";

interface AdvisorMultiSelectProps {
  label: string;
  accent?: "indigo" | "teal";
  options: FacultyBrief[];
  selectedIds: string[];
  excludedIds?: string[];
  excludedReason?: string;
  disabled?: boolean;
  onChange: (nextIds: string[]) => void;
}

export default function AdvisorMultiSelect({
  label,
  accent = "indigo",
  options,
  selectedIds,
  excludedIds = [],
  excludedReason = "เลือกในอีกตำแหน่งแล้ว",
  disabled = false,
  onChange,
}: AdvisorMultiSelectProps) {
  const excludedSet = new Set(excludedIds);
  const selectedSet = new Set(selectedIds);
  const optionMap = new Map(options.map((o) => [o.id, o]));

  const selectedItems = selectedIds
    .map((id) => optionMap.get(id))
    .filter((item): item is FacultyBrief => Boolean(item));

  const availableOptions = options.filter((o) => !selectedSet.has(o.id));

  const chipClass =
    accent === "teal"
      ? "border-teal-200 bg-teal-50 text-teal-800"
      : "border-indigo-200 bg-indigo-50 text-indigo-800";

  const iconClass = accent === "teal" ? "text-teal-600" : "text-indigo-600";

  const removeHoverClass =
    accent === "teal"
      ? "hover:bg-teal-200/70 text-teal-700"
      : "hover:bg-indigo-200/70 text-indigo-700";

  function handleAdd(id: string) {
    if (!id || selectedSet.has(id) || excludedSet.has(id)) return;
    onChange([...selectedIds, id]);
  }

  function handleRemove(id: string) {
    onChange(selectedIds.filter((item) => item !== id));
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700">
          {label}
          {selectedItems.length > 0 && (
            <span className="ml-1.5 text-[11px] font-medium text-slate-400">
              ({selectedItems.length} ท่าน)
            </span>
          )}
        </label>
      </div>

      {/* Selected Advisor Chips */}
      <div
        className={`min-h-[42px] rounded-xl border px-2.5 py-2 flex flex-wrap items-center gap-1.5 ${
          disabled
            ? "border-slate-200 bg-slate-100 text-slate-500"
            : "border-slate-300 bg-white"
        }`}
      >
        {selectedItems.length === 0 ? (
          <span className="text-xs text-slate-400 px-1">
            -- ยังไม่ระบุ --
          </span>
        ) : (
          selectedItems.map((faculty) => (
            <span
              key={faculty.id}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${chipClass}`}
            >
              <UserCheck className={`h-3 w-3 shrink-0 ${iconClass}`} />
              <span className="truncate max-w-[190px]">{faculty.name}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(faculty.id)}
                  title={`นำ ${faculty.name} ออก`}
                  className={`ml-0.5 rounded p-0.5 transition-colors ${removeHoverClass}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))
        )}
      </div>

      {/* Add Selector */}
      {!disabled && (
        <div className="relative">
          <Plus className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <select
            value=""
            onChange={(e) => handleAdd(e.target.value)}
            className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50/70 pl-8 pr-3 py-1.5 text-xs text-slate-700 hover:border-indigo-300 focus:border-indigo-500 focus:bg-white focus:outline-none"
          >
            <option value="">
              + เพิ่ม{label} (เลือกได้มากกว่า 1 ท่าน)...
            </option>
            {availableOptions.map((faculty) => {
              const isExcluded = excludedSet.has(faculty.id);
              const roleTag =
                faculty.role === "ADVISOR"
                  ? "ที่ปรึกษาหลัก"
                  : faculty.role === "CO_ADVISOR"
                  ? "ที่ปรึกษาร่วม"
                  : "";
              return (
                <option
                  key={faculty.id}
                  value={faculty.id}
                  disabled={isExcluded}
                >
                  {faculty.name}
                  {roleTag ? ` [${roleTag}]` : ""}
                  {isExcluded ? ` — (${excludedReason})` : ""}
                </option>
              );
            })}
          </select>
        </div>
      )}
    </div>
  );
}
