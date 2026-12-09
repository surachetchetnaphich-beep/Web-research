"use client";

import { CSSProperties, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Megaphone,
  Pause,
  Play,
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

function getCharsPerSecond(rotateSeconds: number): number {
  if (rotateSeconds <= 0) return 0; // static mode
  if (rotateSeconds <= 8) return 19; // fast
  if (rotateSeconds <= 14) return 13; // normal (default 12)
  return 9; // slow & gentle
}

export default function AnnouncementBar({
  config,
  userRole,
  userDegree,
  previewMode = false,
}: AnnouncementBarProps) {
  const [dismissed, setDismissed] = useState(false);
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [paused, setPaused] = useState(false);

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

  // Pick a fresh starting quote based on today's date (client-side to avoid hydration mismatch)
  useEffect(() => {
    if (!config || config.mode !== "QUOTES" || quotes.length === 0) {
      setQuoteOffset(0);
      return;
    }
    if (previewMode) {
      setQuoteOffset((prev) => prev % quotes.length);
      return;
    }
    const daySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    setQuoteOffset(daySeed % quotes.length);
  }, [config?.mode, quotes.length, previewMode]);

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
  const safeOffset = quotes.length > 0 ? quoteOffset % quotes.length : 0;

  // Build ordered items for the marquee track
  const orderedItems: string[] = isQuoteMode
    ? quotes.length > 0
      ? [
          ...quotes.slice(safeOffset),
          ...quotes.slice(0, safeOffset),
        ]
      : []
    : config.message.trim()
    ? [config.message.trim()]
    : [];

  if (orderedItems.length === 0) return null;

  const tone = getAnnouncementBarTone(config.tone);
  const charsPerSecond = getCharsPerSecond(config.rotateSeconds);
  const shouldScroll = charsPerSecond > 0;

  // Ensure each half of the seamless ticker is wide enough for large desktop monitors
  const singleHalfItems: string[] = [];
  if (shouldScroll) {
    let charAcc = 0;
    let safety = 0;
    while ((singleHalfItems.length === 0 || charAcc < 180) && safety < 4) {
      for (const item of orderedItems) {
        singleHalfItems.push(item);
        charAcc += item.length + 14;
      }
      safety += 1;
    }
  }

  const halfChars = singleHalfItems.reduce((sum, s) => sum + s.length + 12, 0);
  const durationSeconds = shouldScroll
    ? Math.max(14, Math.round(halfChars / charsPerSecond))
    : 0;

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
    setQuoteOffset((prev) => (prev - 1 + quotes.length) % quotes.length);
  }

  function handleNextQuote() {
    if (quotes.length <= 1) return;
    setQuoteOffset((prev) => (prev + 1) % quotes.length);
  }

  const degreeTag =
    config.targetDegree === "MASTER"
      ? "ป.โท"
      : config.targetDegree === "DOCTORAL"
      ? "ป.เอก"
      : null;

  const marqueeStyle: CSSProperties = {
    ["--marquee-duration" as string]: `${durationSeconds}s`,
    animationPlayState: paused ? "paused" : undefined,
  };

  return (
    <div
      role="region"
      aria-label={isQuoteMode ? "กำลังใจนักวิจัย" : "ประกาศสำคัญ"}
      className={`print:hidden w-full transition-colors ${tone.barClass} ${
        previewMode ? "rounded-xl" : ""
      }`}
    >
      <div
        className={`${
          previewMode
            ? "px-3 py-2"
            : "mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-2"
        } flex items-center justify-between gap-2.5`}
      >
        {/* Left: Badge */}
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
          {degreeTag && <span className="ml-0.5 opacity-90">· {degreeTag}</span>}
        </span>

        {/* Center: Smooth Scrolling Marquee (or Static when rotateSeconds === 0) */}
        {shouldScroll ? (
          <div
            className="announcement-marquee-wrap min-w-0 flex-1"
            title="วางเมาส์บนข้อความเพื่อหยุดอ่านชั่วคราว"
          >
            <div
              key={`${config.mode}-${safeOffset}-${durationSeconds}`}
              className="announcement-marquee-track"
              style={marqueeStyle}
            >
              {/* Half A */}
              <div className="flex items-center shrink-0">
                {singleHalfItems.map((text, idx) => (
                  <span
                    key={`a-${idx}`}
                    className="inline-flex items-center whitespace-nowrap text-xs sm:text-[13px] font-medium"
                  >
                    <span>{text}</span>
                    <span
                      aria-hidden="true"
                      className="mx-6 inline-block text-[11px] opacity-65"
                    >
                      ✦
                    </span>
                  </span>
                ))}
              </div>
              {/* Half B (exact clone for seamless -50% infinite loop) */}
              <div className="flex items-center shrink-0" aria-hidden="true">
                {singleHalfItems.map((text, idx) => (
                  <span
                    key={`b-${idx}`}
                    className="inline-flex items-center whitespace-nowrap text-xs sm:text-[13px] font-medium"
                  >
                    <span>{text}</span>
                    <span className="mx-6 inline-block text-[11px] opacity-65">
                      ✦
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs sm:text-[13px] font-medium leading-snug line-clamp-2 sm:line-clamp-1 min-w-0 flex-1">
            {orderedItems[0]}
          </p>
        )}

        {/* Right: Optional Link + Controls + Dismiss */}
        <div className="flex items-center gap-1 shrink-0">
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

          {shouldScroll && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "เล่นข้อความวิ่งต่อ" : "หยุดข้อความวิ่งชั่วคราว"}
              title={paused ? "เล่นต่อ" : "หยุดชั่วคราว"}
              className={`hidden sm:inline-flex rounded-md p-1 transition-colors ${tone.iconBtnClass}`}
            >
              {paused ? (
                <Play className="h-3 w-3" />
              ) : (
                <Pause className="h-3 w-3" />
              )}
            </button>
          )}

          {isQuoteMode && quotes.length > 1 && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handlePrevQuote}
                aria-label="คำให้กำลังใจก่อนหน้า"
                title="ข้อความก่อนหน้า"
                className={`rounded-md p-1 transition-colors ${tone.iconBtnClass}`}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextQuote}
                aria-label="คำให้กำลังใจถัดไป"
                title="ข้อความถัดไป"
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
