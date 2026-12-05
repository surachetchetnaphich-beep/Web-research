"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "thesistrack-theme";
const SYNC_EVENT = "thesistrack-theme-change";

interface ThemeToggleProps {
  showLabel?: boolean;
  variant?: "button" | "menu-row";
  className?: string;
}

export default function ThemeToggle({
  showLabel = false,
  variant = "button",
  className = "",
}: ThemeToggleProps) {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const syncFromDom = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncFromDom();
    setMounted(true);

    const onCustomSync = () => syncFromDom();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const dark = e.newValue === "dark";
        document.documentElement.classList.toggle("dark", dark);
        setIsDark(dark);
      }
    };

    window.addEventListener(SYNC_EVENT, onCustomSync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, onCustomSync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem(STORAGE_KEY, nextDark ? "dark" : "light");
    } catch {
      // ignore storage quota / private mode
    }
    setIsDark(nextDark);
    window.dispatchEvent(new Event(SYNC_EVENT));
  }

  if (variant === "menu-row") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors ${className}`}
      >
        <span className="inline-flex items-center gap-2.5">
          {mounted && isDark ? (
            <Sun className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 text-slate-500 shrink-0" />
          )}
          <span>
            {mounted && isDark
              ? "สลับเป็นโหมดกลางวัน (Light)"
              : "สลับเป็นโหมดกลางคืน (Dark)"}
          </span>
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
            mounted && isDark
              ? "bg-amber-100 text-amber-800"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {mounted && isDark ? "Dark" : "Light"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? "สลับเป็นโหมดกลางวัน (Light Mode)" : "สลับเป็นโหมดกลางคืน (Dark Mode)"}
      aria-label={isDark ? "สลับเป็นโหมดกลางวัน" : "สลับเป็นโหมดกลางคืน"}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 ${
        showLabel ? "px-3 text-xs font-semibold" : "w-9"
      } ${className}`}
    >
      {mounted && isDark ? (
        <Sun className="h-4 w-4 text-amber-400 shrink-0" />
      ) : (
        <Moon className="h-4 w-4 shrink-0" />
      )}
      {showLabel && (
        <span>{mounted && isDark ? "โหมดกลางวัน" : "โหมดกลางคืน"}</span>
      )}
    </button>
  );
}
