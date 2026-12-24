"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  ChevronDown,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareHeart,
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
import ThemeToggle from "@/components/ThemeToggle";
import CursorToggle from "@/components/CursorToggle";
import AnnouncementBar from "@/components/AnnouncementBar";
import UserAvatar from "@/components/UserAvatar";
import { clearAnnouncementBarDismissals } from "@/lib/announcement-bar";

interface NavbarProps {
  user: AuthUser;
  branding?: SiteBranding;
}

export default function Navbar({
  user,
  branding = DEFAULT_BRANDING,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [presenceSyncTrigger, setPresenceSyncTrigger] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef(pathname);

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

  // Close profile dropdown on click outside
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    if (profileOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [profileOpen]);

  // Refresh unread chat count via consolidated presence summary only when leaving /chat
  useEffect(() => {
    if (prevPathRef.current.startsWith("/chat") && !pathname.startsWith("/chat")) {
      setPresenceSyncTrigger((n) => n + 1);
    }
    prevPathRef.current = pathname;
  }, [pathname]);

  const theme = getAccentTheme(branding.accentColor);

  // Compact 3 primary nav items so the top bar always has generous breathing room
  const navItems = [
    {
      href: "/",
      label: "ภาพรวม",
      icon: LayoutDashboard,
      show: true,
    },
    {
      href: "/announcements",
      label: "ข่าวสาร & ลิงก์",
      icon: Megaphone,
      show: true,
    },
    {
      href: "/library",
      label: "ห้องสมุดวิจัย",
      icon: Library,
      show: true,
    },
    {
      href: "/advisor",
      label:
        user.role === "ADMIN"
          ? "ผู้ดูแลระบบ"
          : user.role === "CO_ADVISOR"
          ? "อัปเดต นศ. ในดูแล"
          : "จัดการนักศึกษา",
      icon: user.role === "ADMIN" ? Shield : SlidersHorizontal,
      show:
        user.role === "ADMIN" ||
        user.role === "ADVISOR" ||
        user.role === "CO_ADVISOR",
    },
    {
      href: "/my-thesis",
      label: "งานของฉัน",
      icon: BookOpen,
      show: user.role === "STUDENT",
    },
  ].filter((item) => item.show);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      clearAnnouncementBarDismissals();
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
          <div className="flex h-16 items-center justify-between gap-3">
            {/* Left: Brand + 3 Clean Primary Nav Links */}
            <div className="flex items-center gap-4 lg:gap-6 min-w-0">
              <Link
                href="/"
                className="flex items-center gap-2.5 group min-w-0 shrink-0"
              >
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
                  <span className="block text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate max-w-[150px] sm:max-w-[200px]">
                    {branding.siteName}
                  </span>
                  <span className="hidden xl:block text-[11px] font-medium text-slate-500 truncate max-w-[200px]">
                    {branding.academicTerm || branding.siteSubtitle}
                  </span>
                </div>
              </Link>

              {/* Desktop Primary Nav (3 compact items) */}
              <nav className="hidden md:flex items-center gap-1 shrink-0">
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
                      className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? theme.activeNavClass
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Right: Shared Utility Icons (mounted once across mobile/desktop) + Profile/Mobile Menu */}
            <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="ค้นหาภาพรวมทั้งระบบ (Ctrl+K)"
                aria-label="ค้นหาภาพรวมทั้งระบบ"
                className="inline-flex h-9 w-9 md:w-auto items-center justify-center md:justify-start gap-1.5 rounded-xl border border-slate-200 bg-white md:px-2.5 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 transition-colors"
              >
                <Search className="h-4 w-4" />
                <span className="hidden lg:inline">ค้นหา</span>
              </button>

              <OnlineUsersMenu
                currentUserId={user.id}
                onUnreadChatCountChange={setUnreadChatCount}
                syncTrigger={presenceSyncTrigger}
              />
              <NotificationBell userId={user.id} />

              {/* Desktop Consolidated Profile Dropdown (Mentor + Dark Mode + Account + Guide + Feedback + Logout) */}
              <div ref={profileRef} className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-label="เมนูบัญชีผู้ใช้"
                  className={`flex h-9 items-center gap-2 rounded-xl border px-2.5 transition-colors ${
                    profileOpen ||
                    pathname === "/account" ||
                    pathname === "/guide" ||
                    pathname === "/mentor" ||
                    pathname === "/feedback"
                      ? "border-indigo-300 bg-indigo-50/70"
                      : "border-slate-200 bg-slate-50/70 hover:border-indigo-200 hover:bg-indigo-50/40"
                  }`}
                >
                  <UserAvatar
                    name={user.name}
                    avatarUrl={user.avatarUrl}
                    role={user.role}
                    degreeLevel={user.degreeLevel}
                    size="xs"
                    iconVariant="check"
                  />
                  <span className="hidden lg:block text-xs font-semibold text-slate-800 max-w-[120px] truncate">
                    {user.name}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
                    <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3 flex items-center gap-3">
                      <UserAvatar
                        name={user.name}
                        avatarUrl={user.avatarUrl}
                        role={user.role}
                        degreeLevel={user.degreeLevel}
                        size="md"
                        iconVariant="check"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {user.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {user.email}
                        </p>
                        <span
                          className={`inline-block rounded-full border px-2 py-0 text-[10px] font-medium ${getRoleBadgeColor(
                            user.role
                          )}`}
                        >
                          {getRoleLabel(user.role, user.degreeLevel)}
                        </span>
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        href="/mentor"
                        onClick={() => setProfileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          pathname === "/mentor"
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <Award className="h-4 w-4 text-violet-600" />
                        พี่เลี้ยงวิจัย (Mentor)
                      </Link>

                      <ThemeToggle variant="menu-row" />
                      <CursorToggle />

                      <Link
                        href="/account"
                        onClick={() => setProfileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          pathname === "/account"
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <Settings className="h-4 w-4 text-slate-500" />
                        ตั้งค่าบัญชี & เปลี่ยนรหัสผ่าน
                      </Link>

                      <Link
                        href="/guide"
                        onClick={() => setProfileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          pathname === "/guide"
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <HelpCircle className="h-4 w-4 text-slate-500" />
                        คู่มือการใช้งานระบบ
                      </Link>

                      <Link
                        href="/feedback"
                        onClick={() => setProfileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          pathname === "/feedback"
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <MessageSquareHeart className="h-4 w-4 text-slate-500" />
                        {user.role === "ADMIN"
                          ? "ผลประเมิน & ปัญหาวิจัย (ผู้ดูแลหลักสูตร)"
                          : "ประเมินระบบ & แจ้งปัญหาวิจัย"}
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 p-1.5">
                      <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4" />
                        {loggingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {/* Mobile Menu Button */}
              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                aria-label="Toggle Menu"
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pb-4 pt-3 space-y-3">
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  role={user.role}
                  degreeLevel={user.degreeLevel}
                  size="sm"
                  iconVariant="check"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {user.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{user.email}</p>
                </div>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium shrink-0 ${getRoleBadgeColor(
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
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? theme.activeNavClass
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}

              <Link
                href="/mentor"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  pathname === "/mentor"
                    ? theme.activeNavClass
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Award className="h-4 w-4" />
                พี่เลี้ยงวิจัย (Mentor)
              </Link>

              <ThemeToggle
                variant="menu-row"
                className="rounded-lg py-2.5 text-sm font-medium"
              />

              <Link
                href="/guide"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  pathname === "/guide"
                    ? theme.activeNavClass
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <HelpCircle className="h-4 w-4" />
                คู่มือการใช้งานระบบ
              </Link>

              <Link
                href="/feedback"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  pathname === "/feedback"
                    ? theme.activeNavClass
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <MessageSquareHeart className="h-4 w-4" />
                {user.role === "ADMIN"
                  ? "ผลประเมิน & ปัญหาวิจัย (ผู้ดูแลหลักสูตร)"
                  : "ประเมินระบบ & แจ้งปัญหาวิจัย"}
              </Link>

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
      <AnnouncementBar
        config={branding.announcementBar}
        userRole={user.role}
        userDegree={user.degreeLevel}
      />
      <FloatingChatButton unreadCount={unreadChatCount} />
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        userRole={user.role}
      />
    </>
  );
}
