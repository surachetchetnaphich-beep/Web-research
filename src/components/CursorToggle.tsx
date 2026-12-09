"use client";

import { useEffect, useState } from "react";
import { MousePointer, PenTool, Pencil } from "lucide-react";

export type CursorStyle = "pen" | "pencil" | "default";

const STORAGE_KEY = "thesistrack-cursor";
const SYNC_EVENT = "thesistrack-cursor-change";

const OPTIONS: {
  key: CursorStyle;
  label: string;
  icon: typeof PenTool;
}[] = [
  { key: "pencil", label: "ดินสอ", icon: Pencil },
  { key: "pen", label: "ปากกา", icon: PenTool },
  { key: "default", label: "ปกติ", icon: MousePointer },
];

function applyCursor(style: CursorStyle) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.cursor = style;
}

export default function CursorToggle() {
  const [cursor, setCursor] = useState<CursorStyle>("pencil");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const syncFromDom = () => {
      const val = document.documentElement.dataset.cursor;
      if (val === "pencil" || val === "default" || val === "pen") {
        setCursor(val);
      } else {
        setCursor("pencil");
      }
    };
    syncFromDom();
    setMounted(true);

    const onCustomSync = () => syncFromDom();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next: CursorStyle =
          e.newValue === "pen" || e.newValue === "default"
            ? e.newValue
            : "pencil";
        applyCursor(next);
        setCursor(next);
      }
    };

    window.addEventListener(SYNC_EVENT, onCustomSync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, onCustomSync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function selectCursor(next: CursorStyle) {
    applyCursor(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    setCursor(next);
    window.dispatchEvent(new Event(SYNC_EVENT));
  }

  return (
    <div className="px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <PenTool className="h-3.5 w-3.5 text-indigo-500" />
          เคอร์เซอร์เมาส์ (Cursor)
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = mounted && cursor === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => selectCursor(opt.key)}
              className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                active
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
