"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  Loader2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  NotebookPen,
  Search,
  Settings,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { UserRole } from "@/types/thesis";
import type { GlobalSearchResultItem } from "@/app/api/search/route";
import ThemeToggle from "@/components/ThemeToggle";

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  userRole: UserRole;
}

type GroupFilter =
  | "ALL"
  | "THESIS"
  | "ANNOUNCEMENT"
  | "LIBRARY"
  | "NOTES"
  | "CHAT";

const BADGE_CLASSES: Record<
  NonNullable<GlobalSearchResultItem["badgeVariant"]>,
  string
> = {
  sky: "bg-sky-50 text-sky-700 border-sky-200",
  fuchsia: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function GlobalSearchModal({
  open,
  onClose,
  userRole,
}: GlobalSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<GroupFilter>("ALL");
  const [results, setResults] = useState<GlobalSearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const quickLinks = useMemo(() => {
    const items = [
      {
        label: "ภาพรวมกลุ่มวิจัย (Dashboard)",
        desc: "ดูความคืบหน้าและสถิติภาพรวมทั้งหมด",
        href: "/",
        icon: LayoutDashboard,
      },
      {
        label: "ห้องแชตสนทนา Online / Offline",
        desc:
          userRole === "STUDENT"
            ? "เลือกอาจารย์ที่ต้องการสนทนาและส่งลิงก์เอกสาร"
            : "สนทนากับนักศึกษา ป.โท / ป.เอก และตั้งค่าลบ Log",
        href: "/chat",
        icon: MessageCircle,
      },
      {
        label: "ข่าวสาร & ลิงก์แบบฟอร์ม",
        desc: "ประกาศสำคัญ Template และเอกสารจากอาจารย์",
        href: "/announcements",
        icon: Megaphone,
      },
      {
        label: "ห้องสมุดวิจัยส่วนตัว & ส่วนกลาง",
        desc: "เก็บลิงก์ Paper งานวิจัยส่วนตัวและเปิดแชร์ให้ ป.โท / ป.เอก",
        href: "/library",
        icon: Library,
      },
      {
        label: "พี่เลี้ยงวิจัย (Mentor & The Best Mentor)",
        desc: "ทำเนียบ Mentor ขอคำแนะนำการวิจัย และโหวตคำตอบที่เป็นประโยชน์สูงสุด",
        href: "/mentor",
        icon: Award,
      },
    ];

    if (userRole === "STUDENT") {
      items.push({
        label: "โปรไฟล์ ลิงก์เอกสาร และบันทึกของฉัน",
        desc: "แก้ไขหัวข้อวิจัย ลิงก์ร่างเล่ม และบันทึกบทที่ 1–5",
        href: "/my-thesis",
        icon: BookOpen,
      });
    } else if (
      userRole === "ADMIN" ||
      userRole === "ADVISOR" ||
      userRole === "CO_ADVISOR"
    ) {
      items.push({
        label:
          userRole === "ADMIN"
            ? "แผงควบคุมผู้ดูแลระบบ (Admin)"
            : userRole === "CO_ADVISOR"
            ? "อัปเดตความคืบหน้า นศ. ในความดูแล"
            : "จัดการนักศึกษา & ปรับความคืบหน้า",
        desc:
          userRole === "CO_ADVISOR"
            ? "ปรับ % บทที่ 1–5 เกณฑ์จบ นัดหมาย และบันทึกการปรึกษา นศ. ในดูแล"
            : "เพิ่ม/แก้ไขนักศึกษา ป.โท/ป.เอก ปรับ % และเกณฑ์จบ",
        href: "/advisor",
        icon: SlidersHorizontal,
      });
    }

    items.push(
      {
        label:
          userRole === "ADMIN"
            ? "ผลประเมินระบบ & รับฟังปัญหาวิจัย (ผู้ดูแลหลักสูตร)"
            : "ประเมินระบบ & แจ้งปัญหาวิจัย",
        desc:
          userRole === "ADMIN"
            ? "ดูคะแนนประเมิน 1–5 ดาวและติดตามรายการปัญหาวิจัยทั้งหมด"
            : "ส่งผลประเมินหรือแจ้งปัญหาถึงผู้ดูแลหลักสูตร (เลือกไม่ระบุตัวตนได้)",
        href: "/feedback",
        icon: MessageSquare,
      },
      {
        label: "คู่มือการใช้งานระบบ",
        desc: "ขั้นตอนการใช้งานสำหรับนักศึกษาพร้อมภาพประกอบ",
        href: "/guide",
        icon: HelpCircle,
      },
      {
        label: "ตั้งค่าบัญชีและเปลี่ยนรหัสผ่าน",
        desc: "จัดการข้อมูลส่วนตัวและรหัสผ่านของคุณ",
        href: "/account",
        icon: Settings,
      }
    );

    return items;
  }, [userRole]);

  // Focus input when opened & reset state
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
      setSelectedIndex(0);
    } else {
      setQuery("");
      setGroupFilter("ALL");
      setResults([]);
    }
  }, [open]);

  // Debounced search fetch
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          setResults(Array.isArray(data.results) ? data.results : []);
          setSelectedIndex(0);
        }
      } catch {
        // silent fail
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  const filteredResults = useMemo(() => {
    if (groupFilter === "ALL") return results;
    if (groupFilter === "NOTES") {
      return results.filter(
        (r) => r.group === "COMMENT" || r.group === "MEETING_NOTE"
      );
    }
    return results.filter((r) => r.group === groupFilter);
  }, [results, groupFilter]);

  const activeListLength = query.trim()
    ? filteredResults.length
    : quickLinks.length;

  function navigateTo(href: string) {
    onClose();
    router.push(href);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (activeListLength === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % activeListLength);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + activeListLength) % activeListLength
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (query.trim()) {
        const hit = filteredResults[selectedIndex];
        if (hit) navigateTo(hit.href);
      } else {
        const shortcut = quickLinks[selectedIndex];
        if (shortcut) navigateTo(shortcut.href);
      }
    }
  }

  function getGroupVisual(group: GlobalSearchResultItem["group"]) {
    switch (group) {
      case "THESIS":
        return {
          icon: GraduationCap,
          bg: "bg-indigo-100 text-indigo-700",
          label: "วิทยานิพนธ์",
        };
      case "ANNOUNCEMENT":
        return {
          icon: Megaphone,
          bg: "bg-sky-100 text-sky-700",
          label: "ข่าวสาร",
        };
      case "LIBRARY":
        return {
          icon: Library,
          bg: "bg-emerald-100 text-emerald-700",
          label: "ห้องสมุดวิจัย",
        };
      case "COMMENT":
        return {
          icon: MessageSquare,
          bg: "bg-amber-100 text-amber-700",
          label: "ข้อเสนอแนะ",
        };
      case "MEETING_NOTE":
        return {
          icon: NotebookPen,
          bg: "bg-teal-100 text-teal-700",
          label: "บันทึกการปรึกษา",
        };
      case "CHAT":
        return {
          icon: MessageCircle,
          bg: "bg-emerald-100 text-emerald-700",
          label: "แชต",
        };
    }
  }

  if (!open) return null;

  const counts = {
    ALL: results.length,
    THESIS: results.filter((r) => r.group === "THESIS").length,
    ANNOUNCEMENT: results.filter((r) => r.group === "ANNOUNCEMENT").length,
    LIBRARY: results.filter((r) => r.group === "LIBRARY").length,
    NOTES: results.filter(
      (r) => r.group === "COMMENT" || r.group === "MEETING_NOTE"
    ).length,
    CHAT: results.filter((r) => r.group === "CHAT").length,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 px-4 pt-16 sm:pt-24 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Search Input Row */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          {loading ? (
            <Loader2 className="h-5 w-5 text-indigo-600 animate-spin shrink-0" />
          ) : (
            <Search className="h-5 w-5 text-slate-400 shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อนักศึกษา หัวข้อวิจัย บันทึกรายบท ข่าวสาร ข้อเสนอแนะ หรือชื่ออาจารย์..."
            className="flex-1 bg-transparent text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              title="ล้างคำค้นหา"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
          >
            ESC
          </button>
        </div>

        {/* Category Filter Tabs (only when searching) */}
        {query.trim() && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold">
            {(
              [
                { key: "ALL", label: "ทั้งหมด" },
                { key: "THESIS", label: "วิทยานิพนธ์" },
                { key: "LIBRARY", label: "ห้องสมุดวิจัย" },
                { key: "ANNOUNCEMENT", label: "ข่าวสาร & ลิงก์" },
                { key: "NOTES", label: "ข้อเสนอแนะ & บันทึก" },
                { key: "CHAT", label: "เปิดแชต" },
              ] as { key: GroupFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setGroupFilter(tab.key);
                  setSelectedIndex(0);
                }}
                className={`rounded-full px-2.5 py-0.5 transition-colors ${
                  groupFilter === tab.key
                    ? "bg-indigo-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300"
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="space-y-1 p-1">
              <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">
                    โหมดการแสดงผล (Light / Dark Mode)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    สลับโหมดถนอมสายตาได้ทุกเมื่อ (หน้าพิมพ์ PDF คงพื้นขาวเสมอ)
                  </p>
                </div>
                <ThemeToggle showLabel />
              </div>

              <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                ทางลัดไปหน้าต่างๆ
              </p>
              {quickLinks.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === selectedIndex;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => navigateTo(item.href)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active ? "bg-indigo-50 text-indigo-900" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {item.label}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : loading && filteredResults.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              กำลังค้นหาข้อมูลในระบบ...
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700">
                ไม่พบผลลัพธ์สำหรับ &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-slate-400">
                ลองค้นหาด้วยชื่อนักศึกษา รหัสนักศึกษา คำสำคัญในหัวข้อวิจัย หรือชื่อข่าวสาร
              </p>
            </div>
          ) : (
            <div className="space-y-1 p-1">
              {filteredResults.map((item, idx) => {
                const vis = getGroupVisual(item.group);
                const Icon = vis.icon;
                const active = idx === selectedIndex;
                const badgeStyle =
                  BADGE_CLASSES[item.badgeVariant || "slate"];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => navigateTo(item.href)}
                    className={`w-full flex items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active ? "bg-indigo-50/90" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${vis.bg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 truncate max-w-[320px] sm:max-w-[400px]">
                            {item.title}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0 text-[10px] font-medium text-slate-500">
                            {vis.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    {item.badge && (
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            ใช้ปุ่ม ↑ ↓ เพื่อเลือก และ Enter เพื่อเปิดหน้าทันที
          </span>
          <span>คีย์ลัด: Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
