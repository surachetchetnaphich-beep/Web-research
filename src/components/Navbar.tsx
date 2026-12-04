"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  UserCheck,
  X,
} from "lucide-react";
import type { AuthUser, SiteBranding } from "@/types/thesis";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import { DEFAULT_BRANDING, getAccentTheme } from "@/lib/branding-client";
import NotificationBell from "@/components/NotificationBell";
import OnlineUsersMenu from "@/components/OnlineUsersMenu";
import FloatingChatButton from "@/components/FloatingChatButton";
import GlobalSearchModal from "@/components/GlobalSearchModal";

interface NavbarProps {
  user: AuthUser;
  branding?: SiteBranding;
}

export default function Navbar({ user, branding = DEFAULT_BRANDING }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);

  // Global Ctrl+K / Cmd+K shortcut for Global Search
  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadUnread() {
      try {
        const res = await fetch("/api/chat/unread");
        if (res.ok && active) {
          const data = await res.json();
          setUnreadChatCount(Number(data.unreadCount) || 0);
        }
      } catch {
        // silent fail
      }
    }
    loadUnread();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadUnread();
      }
    }, 25000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname]);

  const theme = getAccentTheme(branding.accentColor);

  const navItems = [
    {
      href: "/",
      label: "ภาพรวมกลุ่มวิจัย",
      icon: LayoutDashboard,
      show: true,
      badge: 0,
    },
    {
      href: "/announcements",
      label: "ข่าวสาร & ลิงก์",
      icon: Megaphone,
      show: true,
      badge: 0,
    },
    {
      href: "/advisor",
      label:
        user.role === "ADMIN"
          ? "แผงควบคุม (Admin)"
          : "จัดการนักศึกษา",
      icon: user.role === "ADMIN" ? Shield : SlidersHorizontal,
      show: user.role === "ADMIN" || user.role === "ADVISOR",
      badge: 0,
    },
    {
      href: "/my-thesis",
      label: "โปรไฟล์ของฉัน",
      icon: BookOpen,
      show: user.role === "STUDENT",
      badge: 0,
    },
    {
      href: "/guide",
      label: "คู่มือใช้งาน",
      icon: HelpCircle,
      show: true,
      badge: 0,
    },
  ].filter((item) => item.show);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 lg:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 lg:gap-4 min-w-0">
            <Link href="/" className="flex items-center gap-2 group min-w-0 shrink-0">
              {branding.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={branding.logoUrl}
                  alt={branding.siteName}
                  className="h-9 w-9 shrink-0 rounded-xl object-contain border border-slate-200 bg-white p-1 shadow-sm"
                />
              ) : (
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-colors ${theme.brandBgClass} ${theme.brandHoverClass}`}
                >
                  <GraduationCap className="h-5 w-5" />
                </div>
              )}
              <div className="leading-tight min-w-0">
                <div className="flex items-center gap-2">
                  <span className="block text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate max-w-[140px] xl:max-w-[190px]">
                    {branding.siteName}
                  </span>
                </div>
                <span className="hidden xl:block text-[11px] font-medium text-slate-500 truncate max-w-[190px]">
                  {branding.academicTerm || branding.siteSubtitle}
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-1.5 rounded-lg px-2 xl:px-2.5 py-2 text-xs xl:text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? theme.activeNavClass
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                    {item.badge > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right User Panel */}
          <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="ค้นหาภาพรวมทั้งระบบ (Ctrl+K)"
              aria-label="ค้นหาภาพรวมทั้งระบบ"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 text-xs font-medium text-slate-500 hover:border-indigo-300 hover:bg-white hover:text-indigo-700 transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">ค้นหา...</span>
              <kbd className="hidden xl:inline-block rounded border border-slate-200 bg-white px-1.5 py-0 text-[10px] font-semibold text-slate-400">
                Ctrl K
              </kbd>
            </button>
            <OnlineUsersMenu currentUserId={user.id} />
            <NotificationBell userId={user.id} />

            <Link
              href="/account"
              title="ตั้งค่าบัญชีและเปลี่ยนรหัสผ่าน"
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${
                pathname === "/account"
                  ? "border-indigo-300 bg-indigo-50/70"
                  : "border-slate-200 bg-slate-50/70 hover:border-indigo-200 hover:bg-indigo-50/40"
              }`}
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 shrink-0">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="leading-tight hidden xl:block">
                <p className="text-xs font-semibold text-slate-800 max-w-[130px] truncate">
                  {user.name}
                </p>
                <span
                  className={`inline-block mt-0.5 rounded-full border px-2 py-0 text-[10px] font-medium ${getRoleBadgeColor(
                    user.role
                  )}`}
                >
                  {getRoleLabel(user.role, user.degreeLevel)}
                </span>
              </div>
              <Settings className="h-3.5 w-3.5 text-slate-400" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="ออกจากระบบ"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">ออกจากระบบ</span>
            </button>
          </div>

          {/* Mobile & Tablet Search + Presence + Bell + Menu Button */}
          <div className="flex lg:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="ค้นหาภาพรวมทั้งระบบ"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
            >
              <Search className="h-4 w-4" />
            </button>
            <OnlineUsersMenu currentUserId={user.id} />
            <NotificationBell userId={user.id} />
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pb-4 pt-3 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <div>
              <p className="text-sm font-semibold text-slate-800">{user.name}</p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getRoleBadgeColor(
                user.role
              )}`}
            >
              {getRoleLabel(user.role, user.degreeLevel)}
            </span>
          </div>

          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? theme.activeNavClass
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                pathname === "/account"
                  ? theme.activeNavClass
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Settings className="h-4 w-4" />
              ตั้งค่าบัญชีและรหัสผ่าน
            </Link>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            ออกจากระบบ
          </button>
        </div>
      )}
    </header>
    <FloatingChatButton unreadCount={unreadChatCount} />
    <GlobalSearchModal
      open={searchOpen}
      onClose={() => setSearchOpen(false)}
      userRole={user.role}
    />
    </>
  );
}
