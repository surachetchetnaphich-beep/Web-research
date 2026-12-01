"use client";

import { FormEvent, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { DegreeLevel, MilestoneDefinition } from "@/types/thesis";
import {
  DEFAULT_DOCTORAL_MILESTONE_ITEMS,
  DEFAULT_MILESTONE_ITEMS,
  getDegreeMeta,
} from "@/lib/thesis-utils";

interface MilestoneConfigModalProps {
  degreeLevel: DegreeLevel;
  initialDefinitions: MilestoneDefinition[];
  onClose: () => void;
  onSaved: (updated: MilestoneDefinition[], degreeLevel: DegreeLevel) => void;
}

export default function MilestoneConfigModal({
  degreeLevel,
  initialDefinitions,
  onClose,
  onSaved,
}: MilestoneConfigModalProps) {
  const degreeMeta = getDegreeMeta(degreeLevel);
  const [items, setItems] = useState<MilestoneDefinition[]>(() =>
    initialDefinitions.map((m) => ({ ...m }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function handleAdd() {
    if (items.length >= 15) {
      setError("กำหนดหัวข้อเกณฑ์สำเร็จการศึกษาได้สูงสุด 15 ข้อ");
      return;
    }
    setError("");
    setItems((prev) => [
      ...prev,
      {
        key: `ms_${Date.now()}_${prev.length}`,
        short: "",
        full: "",
      },
    ]);
  }

  function handleRemove(index: number) {
    if (items.length <= 1) {
      setError("ต้องมีหัวข้อเกณฑ์สำเร็จการศึกษาอย่างน้อย 1 ข้อ");
      return;
    }
    setError("");
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  }

  function handleUpdate(
    index: number,
    field: "full" | "short",
    value: string
  ) {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  }

  function handleResetDefault() {
    setError("");
    const defaults =
      degreeLevel === "DOCTORAL"
        ? DEFAULT_DOCTORAL_MILESTONE_ITEMS
        : DEFAULT_MILESTONE_ITEMS;
    setItems(defaults.map((m) => ({ ...m })));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const cleaned = items
      .map((item) => ({
        key: item.key,
        full: item.full.trim(),
        short: item.short.trim() || item.full.trim().slice(0, 18),
      }))
      .filter((item) => item.full.length > 0);

    if (cleaned.length === 0) {
      setError("กรุณากรอกชื่อหัวข้อเกณฑ์จบอย่างน้อย 1 ข้อ");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/milestones", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestones: cleaned, degreeLevel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถบันทึกหัวข้อเกณฑ์จบได้");
        return;
      }
      onSaved(data.milestones, degreeLevel);
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 my-8 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                กำหนดหัวข้อเกณฑ์สำเร็จการศึกษา — {degreeMeta.full}
              </h3>
              <p className="text-xs text-slate-500">
                เพิ่ม แก้ไข เรียงลำดับ หรือลบหัวข้อได้ตามเกณฑ์ของหลักสูตร {degreeMeta.short} (แยกอิสระจากหลักสูตรอื่น)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
            {items.map((item, idx) => (
              <div
                key={item.key}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row gap-2.5 sm:items-center"
              >
                <div className="flex items-center gap-1 shrink-0">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-xs font-bold text-emerald-800">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                    title="เลื่อนขึ้น"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                    title="เลื่อนลง"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 flex-1">
                  <div className="sm:col-span-7">
                    <input
                      type="text"
                      required
                      value={item.full}
                      onChange={(e) => handleUpdate(idx, "full", e.target.value)}
                      placeholder="ชื่อหัวข้อเต็ม เช่น ผ่านสอบวัดคุณสมบัติ (QE)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={item.short}
                      onChange={(e) => handleUpdate(idx, "short", e.target.value)}
                      placeholder="ป้ายย่อ (เช่น สอบ QE)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="self-end sm:self-center rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                  title="ลบหัวข้อนี้"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มหัวข้อใหม่ ({items.length}/15)
            </button>

            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่าเริ่มต้น ({degreeMeta.short})
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "กำลังบันทึก..." : "บันทึกหัวข้อเกณฑ์จบ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
