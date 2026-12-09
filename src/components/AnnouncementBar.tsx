"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Megaphone,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AnnouncementBarConfig,
  DegreeLevel,
  UserRole,
} from "@/types/thesis";
import {
  getAnnouncementBarDismissKey,
  getAnnouncementBarTone,
} from "@/lib/announcement-bar";

interface AnnouncementBarProps {
  config?: AnnouncementBarConfig | null;
  userRole?: UserRole;
  userDegree?: DegreeLevel;
  previewMode?: boolean;
}

function getBangkokDateStamp(): string {
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export default function AnnouncementBar({
  config,
  userRole,
  userDegree,
  previewMode = false,
}: AnnouncementBarProps) {
  const [dismissed, setDismissed] = useState(false);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  const quotes = useMemo(
    () => (config?.quotes ?? []).filter((q) => q.trim().length > 0),
    [config?.quotes]
  );

  const storageKey = useMemo(() => {
    if (!config) return "";
    const base = getAnnouncementBarDismissKey(config);
    // In QUOTES mode, dismissing hides for today only; in URGENT mode, hides until message changes
    return config.mode === "QUOTES" ? `${base}_${getBangkokDateStamp()}` : base;
  }, [config]);

  // Check localStorage dismissal on mount / config change
  useEffect(() => {
    if (previewMode || !config || !config.dismissible || !storageKey) {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [previewMode, config, storageKey]);

  // Pick a fresh starting quote based on today's date (client-side to prevent hydration mismatch)
  useEffect(() => {
    if (!config || config.mode !== "QUOTES" || quotes.length === 0) {
      setQuoteIndex(0);
      return;
    }
    if (previewMode) {
      setQuoteIndex((prev) => prev % quotes.length);
      return;
    }
    const daySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    setQuoteIndex(daySeed % quotes.length);
  }, [config?.mode, quotes.length, previewMode]);

  // Pure client-side rotation timer (0 API requests, 0 DB queries)
  useEffect(() => {
    if (
      !config ||
      !config.enabled ||
      config.mode !== "QUOTES" ||
      quotes.length <= 1 ||
      config.rotateSeconds <= 0 ||
      hovered ||
      dismissed
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setQuoteIndex((prev) => (prev + 1) % quotes.length);
      }
    }, config.rotateSeconds * 1000);

    return () => window.clearInterval(timer);
  }, [
    config?.enabled,
    config?.mode,
    config?.rotateSeconds,
    quotes.length,
    hovered,
    dismissed,
  ]);

  if (!config || !config.enabled) return null;
  if (!previewMode && dismissed) return null;

  // Degree-level targeting for students (Faculty & Admin always see it)
  if (!previewMode && userRole === "STUDENT") {
    const studentDeg: DegreeLevel =
      userDegree === "DOCTORAL" ? "DOCTORAL" : "MASTER";
    if (
      config.targetDegree !== "ALL" &&
      config.targetDegree !== studentDeg
    ) {
      return null;
    }
  }

  const isQuoteMode = config.mode === "QUOTES";
  const safeQuoteIdx = quotes.length > 0 ? quoteIndex % quotes.length : 0;
  const activeText = isQuoteMode
    ? quotes[safeQuoteIdx] || ""
    : config.message.trim();

  if (!activeText) return null;

  const tone = getAnnouncementBarTone(config.tone);

  function handleDismiss() {
    setDismissed(true);
    if (!previewMode && storageKey) {
      try {
        window.localStorage.setItem(storageKey, "1");
      } catch {
        // ignore storage errors
      }
    }
  }

  function handlePrevQuote() {
    if (quotes.length <= 1) return;
    setQuoteIndex((prev) => (prev - 1 + quotes.length) % quotes.length);
  }

  function handleNextQuote() {
    if (quotes.length <= 1) return;
    setQuoteIndex((prev) => (prev + 1) % quotes.length);
  }

  const degreeTag =
    config.targetDegree === "MASTER"
      ? "ป.โท"
      : config.targetDegree === "DOCTORAL"
      ? "ป.เอก"
      : null;

  return (
    <div
      role="region"
      aria-label={isQuoteMode ? "กำลังใจนักวิจัย" : "ประกาศสำคัญ"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`print:hidden w-full transition-colors ${tone.barClass} ${
        previewMode ? "rounded-xl" : ""
      }`}
    >
      <div
        className={`${
          previewMode ? "px-3 py-2" : "mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-2"
        } flex items-center justify-between gap-2.5`}
      >
        {/* Left & Center: Badge + Message + Optional Link */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${tone.badgeClass}`}
          >
            {isQuoteMode ? (
              <>
                <Sparkles className="h-3 w-3" />
                <span className="hidden sm:inline">กำลังใจนักวิจัย</span>
              </>
            ) : (
              <>
                <Megaphone className="h-3 w-3" />
                <span>ประกาศ</span>
              </>
            )}
            {degreeTag && (
              <span className="ml-0.5 opacity-90">· {degreeTag}</span>
            )}
          </span>

          <p className="text-xs sm:text-[13px] font-medium leading-snug line-clamp-2 sm:line-clamp-1 min-w-0 flex-1">
            {activeText}
          </p>

          {config.linkUrl && (
            <a
              href={config.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-semibold transition-colors shrink-0 ${tone.linkClass}`}
            >
              <span>{config.linkLabel || "ดูรายละเอียด"}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Right: Quote Navigation + Dismiss */}
        <div className="flex items-center gap-1 shrink-0">
          {isQuoteMode && quotes.length > 1 && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handlePrevQuote}
                aria-label="คำให้กำลังใจก่อนหน้า"
                title="ก่อนหน้า"
                className={`rounded-md p-1 transition-colors ${tone.iconBtnClass}`}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="hidden md:inline text-[10px] font-semibold opacity-80 tabular-nums px-0.5">
                {safeQuoteIdx + 1}/{quotes.length}
              </span>
              <button
                type="button"
                onClick={handleNextQuote}
                aria-label="คำให้กำลังใจถัดไป"
                title="ถัดไป"
                className={`rounded-md p-1 transition-colors ${tone.iconBtnClass}`}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {config.dismissible && !previewMode && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="ซ่อนแถบประกาศชั่วคราว"
              title="ซ่อนแถบนี้ชั่วคราว"
              className={`rounded-md p-1 transition-colors ${tone.iconBtnClass}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
