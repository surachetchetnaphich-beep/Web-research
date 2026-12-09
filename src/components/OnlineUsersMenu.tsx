"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, Radio, RefreshCw, Users } from "lucide-react";
import {
  formatRelativeThaiTime,
  formatThaiDateTime,
  getLatestActivityTime,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import { isUserIdle, subscribeUserResume } from "@/lib/client-activity";
import UserAvatar from "@/components/UserAvatar";

const PRESENCE_POLL_INTERVAL_MS = 150_000; // 2.5 minutes (quota-friendly for Vercel & Neon)
const PRESENCE_IDLE_PAUSE_MS = 5 * 60 * 1000; // Pause polling after 5 min idle so Neon can auto-suspend

interface PresenceUser {
  id: string;
  name: string;
  role: string;
  degreeLevel?: string | null;
  studentCode?: string | null;
  avatarUrl?: string | null;
  loginCount?: number;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  isOnline: boolean;
}

interface CohortLoginStats {
  masterTotalLogins: number;
  doctoralTotalLogins: number;
  combinedTotalLogins: number;
}

export default function OnlineUsersMenu({
  currentUserId,
  onUnreadChatCountChange,
  syncTrigger = 0,
}: {
  currentUserId: string;
  onUnreadChatCountChange?: (count: number) => void;
  syncTrigger?: number;
}) {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [cohortStats, setCohortStats] = useState<CohortLoginStats | null>(null);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  const unreadCbRef = useRef(onUnreadChatCountChange);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    unreadCbRef.current = onUnreadChatCountChange;
  }, [onUnreadChatCountChange]);

  function getPresenceRoleBadgeClass(role: string, degreeLevel?: string | null) {
    if (role === "STUDENT") {
      return degreeLevel === "DOCTORAL"
        ? "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200"
        : "bg-sky-50 text-sky-700 border-sky-200";
    }
    return getRoleBadgeColor(role);
  }

  const fetchPresence = useCallback(
    async (options: { full?: boolean; showSpinner?: boolean } = {}) => {
      const full = Boolean(options.full);
      const showSpinner = Boolean(options.showSpinner);
      if (showSpinner) setLoading(true);
      try {
        const endpoint = full ? "/api/presence" : "/api/presence?mode=summary";
        const res = await fetch(endpoint, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.onlineCount === "number") {
            setOnlineCount(data.onlineCount);
          }
          if (typeof data.unreadChatCount === "number") {
            unreadCbRef.current?.(data.unreadChatCount);
          }
          if (full) {
            if (Array.isArray(data.users)) {
              setUsers(data.users);
            }
            if (data.cohortLoginStats) {
              setCohortStats(data.cohortLoginStats);
            }
          }
        }
      } catch {
        // silent fail
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    []
  );

  // Initial lightweight summary fetch + smart polling (every 2.5 min while visible & not idle)
  useEffect(() => {
    fetchPresence({ full: false, showSpinner: false });

    const interval = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !isUserIdle(PRESENCE_IDLE_PAUSE_MS)
      ) {
        fetchPresence({ full: openRef.current, showSpinner: false });
      }
    }, PRESENCE_POLL_INTERVAL_MS);

    const unsubscribeResume = subscribeUserResume({
      idleThresholdMs: PRESENCE_IDLE_PAUSE_MS,
      minCooldownMs: 30_000,
      onResume: () => {
        fetchPresence({ full: openRef.current, showSpinner: false });
      },
    });

    return () => {
      clearInterval(interval);
      unsubscribeResume();
    };
  }, [fetchPresence]);

  // Refresh summary when Navbar signals a chat-page exit
  useEffect(() => {
    if (syncTrigger > 0) {
      fetchPresence({ full: openRef.current, showSpinner: false });
    }
  }, [syncTrigger, fetchPresence]);

  // Lazily load full user list only when the dropdown menu is opened
  useEffect(() => {
    if (open) {
      fetchPresence({ full: true, showSpinner: true });
    }
  }, [open, fetchPresence]);

  // Close on click outside
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const onlineUsers = users.filter((u) => u.isOnline);
  const recentUsers = users.filter((u) => !u.isOnline);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="ผู้ที่กำลังออนไลน์และเข้าสู่ระบบล่าสุด"
        title="ผู้ที่กำลังออนไลน์ & เข้าสู่ระบบล่าสุด"
        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
          open
            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
            : "border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50/40"
        }`}
      >
        <span className="relative flex h-2.5 w-2.5">
          {onlineCount > 0 && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
              onlineCount > 0 ? "bg-emerald-500" : "bg-slate-300"
            }`}
          />
        </span>
        <Users className="h-3.5 w-3.5" />
        <span className="tabular-nums">{onlineCount}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Radio className="h-4 w-4 text-emerald-600" />
                สถานะออนไลน์ & เข้าสู่ระบบล่าสุด
              </h3>
              <p className="text-[11px] text-slate-500">
                กำลังออนไลน์ {onlineUsers.length} คน · อาจารย์และ นศ. ป.โท/ป.เอก {users.length} คน
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchPresence({ full: true, showSpinner: true })}
              disabled={loading}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 disabled:opacity-50"
              title="รีเฟรชสถานะ"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Combined Master's & Doctoral Student Login Totals */}
          {cohortStats && (
            <div className="border-b border-slate-100 bg-slate-50/90 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-slate-600">
                สะสม Login นศ.:
              </span>
              <div className="flex items-center gap-1.5 tabular-nums">
                <span className="rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-800">
                  ป.โท {cohortStats.masterTotalLogins.toLocaleString("th-TH")}
                </span>
                <span className="rounded-full bg-fuchsia-100 px-2 py-0.5 font-bold text-fuchsia-800">
                  ป.เอก {cohortStats.doctoralTotalLogins.toLocaleString("th-TH")}
                </span>
                <span className="rounded-full bg-indigo-600 px-2 py-0.5 font-bold text-white">
                  รวม {cohortStats.combinedTotalLogins.toLocaleString("th-TH")} ครั้ง
                </span>
              </div>
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {/* Online Now Section */}
            <div className="p-3 space-y-2 bg-emerald-50/35">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 px-1">
                กำลังออนไลน์อยู่ขณะนี้ ({onlineUsers.length})
              </p>
              {onlineUsers.length === 0 ? (
                <p className="px-1 text-xs text-slate-500">ไม่มีผู้ใช้ออนไลน์</p>
              ) : (
                <div className="space-y-1.5">
                  {onlineUsers.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-200/70 bg-white px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <UserAvatar
                            name={u.name}
                            avatarUrl={u.avatarUrl}
                            role={u.role}
                            degreeLevel={u.degreeLevel}
                            size="sm"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {u.name}
                            </span>
                            {u.id === currentUserId && (
                              <span className="rounded-full bg-indigo-100 px-1.5 py-0 text-[9px] font-semibold text-indigo-700">
                                คุณ
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span
                              className={`rounded-full border px-1.5 py-0 text-[9px] font-medium ${getPresenceRoleBadgeClass(
                                u.role,
                                u.degreeLevel
                              )}`}
                            >
                              {getRoleLabel(u.role, u.degreeLevel)}
                            </span>
                            {(() => {
                              const latest = getLatestActivityTime(
                                u.lastActiveAt,
                                u.lastLoginAt
                              );
                              return latest ? (
                                <span
                                  className="text-[10px] text-slate-400"
                                  title={formatThaiDateTime(latest)}
                                >
                                  ล่าสุด: {formatRelativeThaiTime(latest)}
                                </span>
                              ) : null;
                            })()}
                            {u.role === "STUDENT" && (u.loginCount ?? 0) > 0 && (
                              <span className="rounded bg-slate-100 px-1.5 py-0 text-[9px] font-semibold text-slate-600 tabular-nums">
                                สะสม {u.loginCount} ครั้ง
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        ออนไลน์
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Logins Section */}
            {recentUsers.length > 0 && (
              <div className="p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                  เข้าใช้งานล่าสุด ({recentUsers.length})
                </p>
                <div className="space-y-1">
                  {recentUsers.map((u) => {
                    const lastTime = getLatestActivityTime(
                      u.lastActiveAt,
                      u.lastLoginAt
                    );
                    return (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative shrink-0">
                            <UserAvatar
                              name={u.name}
                              avatarUrl={u.avatarUrl}
                              role={u.role}
                              degreeLevel={u.degreeLevel}
                              size="sm"
                            />
                            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-slate-300 ring-2 ring-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-slate-800 truncate">
                                {u.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1">
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0 text-[9px] font-medium ${getPresenceRoleBadgeClass(
                                  u.role,
                                  u.degreeLevel
                                )}`}
                              >
                                {getRoleLabel(u.role, u.degreeLevel)}
                              </span>
                              {u.role === "STUDENT" && (u.loginCount ?? 0) > 0 && (
                                <span className="rounded bg-slate-100 px-1.5 py-0 text-[9px] font-semibold text-slate-600 tabular-nums">
                                  สะสม {u.loginCount} ครั้ง
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600"
                            title={lastTime ? formatThaiDateTime(lastTime) : undefined}
                          >
                            <Clock className="h-3 w-3 text-slate-400" />
                            {formatRelativeThaiTime(lastTime)}
                          </p>
                          {lastTime && (
                            <p className="text-[10px] text-slate-400">
                              {formatThaiDateTime(lastTime)}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
