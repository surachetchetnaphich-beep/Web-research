"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Bell,
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  Library,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MessageSquareHeart,
  NotebookPen,
  Reply,
} from "lucide-react";
import { formatThaiDateTime } from "@/lib/thesis-utils";

interface ActivityItem {
  id: string;
  type:
    | "ANNOUNCEMENT"
    | "COMMENT"
    | "REPLY"
    | "MEETING_NOTE"
    | "UPCOMING_MEETING"
    | "CHAT"
    | "FEEDBACK"
    | "MENTOR"
    | "REVISION_TASK"
    | "LIBRARY";
  title: string;
  subtitle: string;
  href: string;
  timestamp: string;
  actorName?: string;
}

export default function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [lastSeenAt, setLastSeenAt] = useState<number>(0);
  const [loaded, setLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const storageKey = `thesis_notif_last_seen_${userId}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setLastSeenAt(Number(saved) || 0);
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch("/api/activity")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.activities) {
          setActivities(data.activities);
          setLoaded(true);
        }
      })
      .catch(() => {
        // silent fail
      });

    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const unreadCount = useMemo(() => {
    if (!loaded) return 0;
    return activities.filter(
      (a) => new Date(a.timestamp).getTime() > lastSeenAt
    ).length;
  }, [activities, lastSeenAt, loaded]);

  function markAllRead() {
    const now = Date.now();
    setLastSeenAt(now);
    try {
      window.localStorage.setItem(storageKey, String(now));
    } catch {
      // ignore
    }
  }

  function handleToggle() {
    setOpen((prev) => !prev);
  }

  function getTypeVisual(type: ActivityItem["type"]) {
    switch (type) {
      case "UPCOMING_MEETING":
        return {
          icon: CalendarClock,
          bg: "bg-emerald-100 text-emerald-700",
        };
      case "ANNOUNCEMENT":
        return {
          icon: Megaphone,
          bg: "bg-indigo-100 text-indigo-700",
        };
      case "REPLY":
        return {
          icon: Reply,
          bg: "bg-sky-100 text-sky-700",
        };
      case "COMMENT":
        return {
          icon: MessageSquare,
          bg: "bg-teal-100 text-teal-700",
        };
      case "CHAT":
        return {
          icon: MessageCircle,
          bg: "bg-violet-100 text-violet-700",
        };
      case "FEEDBACK":
        return {
          icon: MessageSquareHeart,
          bg: "bg-rose-100 text-rose-700",
        };
      case "MENTOR":
        return {
          icon: Award,
          bg: "bg-amber-100 text-amber-800",
        };
      case "REVISION_TASK":
        return {
          icon: ClipboardCheck,
          bg: "bg-indigo-100 text-indigo-700",
        };
      case "LIBRARY":
        return {
          icon: Library,
          bg: "bg-emerald-100 text-emerald-700",
        };
      case "MEETING_NOTE":
      default:
        return {
          icon: NotebookPen,
          bg: "bg-amber-100 text-amber-700",
        };
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="การแจ้งเตือนความเคลื่อนไหวล่าสุด"
        title="ความเคลื่อนไหวล่าสุด"
        className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
          open
            ? "border-indigo-300 bg-indigo-50 text-indigo-700"
            : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-slate-50"
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ความเคลื่อนไหวล่าสุด
              </h3>
              <p className="text-[11px] text-slate-500">
                แชต Checklist ข่าวสาร ห้องสมุดวิจัย ข้อเสนอแนะ และวันนัดหมาย
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <CheckCheck className="h-3 w-3" />
                อ่านทั้งหมด
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {activities.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                ยังไม่มีความเคลื่อนไหวในระบบ
              </p>
            ) : (
              activities.map((item) => {
                const vis = getTypeVisual(item.type);
                const Icon = vis.icon;
                const isUnread =
                  new Date(item.timestamp).getTime() > lastSeenAt;

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      markAllRead();
                      setOpen(false);
                    }}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors ${
                      isUnread ? "bg-indigo-50/35" : ""
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${vis.bg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 line-clamp-1">
                          {item.title}
                        </p>
                        {isUnread && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {item.subtitle}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {formatThaiDateTime(item.timestamp)}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
