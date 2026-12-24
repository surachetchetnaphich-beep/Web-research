"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Library,
  Link2,
  Lock,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  AuthUser,
  ResearchLibraryCategory,
  ResearchLibraryItemDto,
} from "@/types/thesis";
import {
  getLibraryShareMeta,
  getUrlHostname,
  LIBRARY_CATEGORY_META,
  parseLibraryTags,
  VALID_LIBRARY_CATEGORIES,
} from "@/lib/library-utils";
import {
  formatRelativeThaiTime,
  formatThaiDate,
  getDegreeMeta,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import { buildAiChatPromptUrl } from "@/lib/ai-agent-shared";
import UserAvatar from "@/components/UserAvatar";

interface ResearchLibraryClientProps {
  user: AuthUser;
  initialMyItems: ResearchLibraryItemDto[];
  initialSharedItems: ResearchLibraryItemDto[];
  initialTab?: "MY" | "SHARED";
}

export default function ResearchLibraryClient({
  user,
  initialMyItems,
  initialSharedItems,
  initialTab = "MY",
}: ResearchLibraryClientProps) {
  const router = useRouter();
  const isStudent = user.role === "STUDENT";
  const isAdmin = user.role === "ADMIN";
  const myDegree = user.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";

  const [tab, setTab] = useState<"MY" | "SHARED">(initialTab);
  const [myItems, setMyItems] =
    useState<ResearchLibraryItemDto[]>(initialMyItems);
  const [sharedItems, setSharedItems] =
    useState<ResearchLibraryItemDto[]>(initialSharedItems);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | ResearchLibraryCategory
  >("ALL");
  const [myShareFilter, setMyShareFilter] = useState<
    "ALL" | "PRIVATE" | "SHARED"
  >("ALL");
  const [sharedCohortFilter, setSharedCohortFilter] = useState<
    "ALL" | "MASTER" | "DOCTORAL"
  >("ALL");

  // Modal form state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [authorsYear, setAuthorsYear] = useState("");
  const [category, setCategory] = useState<ResearchLibraryCategory>("PAPER");
  const [tags, setTags] = useState("");
  const [summary, setSummary] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [shareToMaster, setShareToMaster] = useState(
    myDegree === "MASTER" || !isStudent
  );
  const [shareToDoctoral, setShareToDoctoral] = useState(
    myDegree === "DOCTORAL" || !isStudent
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Quick action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? "" : prev));
    }, 3200);
  }

  function isVisibleInMySharedFeed(item: ResearchLibraryItemDto): boolean {
    if (!item.isShared) return false;
    if (isStudent) {
      return myDegree === "DOCTORAL"
        ? item.shareToDoctoral
        : item.shareToMaster;
    }
    return item.shareToMaster || item.shareToDoctoral;
  }

  function syncItemIntoState(saved: ResearchLibraryItemDto) {
    if (saved.ownerId === user.id) {
      setMyItems((prev) => {
        const exists = prev.some((x) => x.id === saved.id);
        return exists
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev];
      });
    }

    setSharedItems((prev) => {
      const shouldShow = isVisibleInMySharedFeed(saved);
      const exists = prev.some((x) => x.id === saved.id);
      if (shouldShow) {
        return exists
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev];
      }
      return prev.filter((x) => x.id !== saved.id);
    });
  }

  function openCreateModal() {
    setEditingId(null);
    setTitle("");
    setUrl("");
    setAuthorsYear("");
    setCategory("PAPER");
    setTags("");
    setSummary("");
    setIsShared(false);
    setShareToMaster(myDegree === "MASTER" || !isStudent);
    setShareToDoctoral(myDegree === "DOCTORAL" || !isStudent);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(item: ResearchLibraryItemDto) {
    setEditingId(item.id);
    setTitle(item.title);
    setUrl(item.url);
    setAuthorsYear(item.authorsYear || "");
    setCategory(item.category);
    setTags(item.tags || "");
    setSummary(item.summary || "");
    setIsShared(item.isShared);
    setShareToMaster(
      item.isShared
        ? item.shareToMaster
        : myDegree === "MASTER" || !isStudent
    );
    setShareToDoctoral(
      item.isShared
        ? item.shareToDoctoral
        : myDegree === "DOCTORAL" || !isStudent
    );
    setFormError("");
    setModalOpen(true);
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (isShared && !shareToMaster && !shareToDoctoral) {
      setFormError(
        "กรุณาติ๊กเลือกกลุ่มเป้าหมายอย่างน้อย 1 กลุ่ม (ป.โท หรือ ป.เอก) สำหรับการแชร์เข้าส่วนกลาง"
      );
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingId
        ? `/api/library/${editingId}`
        : "/api/library";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          url,
          authorsYear,
          category,
          tags,
          summary,
          isShared,
          shareToMaster: isShared ? shareToMaster : false,
          shareToDoctoral: isShared ? shareToDoctoral : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "ไม่สามารถบันทึกรายการได้");
        return;
      }

      const saved = data.item as ResearchLibraryItemDto;
      syncItemIntoState(saved);
      setModalOpen(false);
      showToast(
        saved.isShared
          ? "บันทึกและแชร์เข้าห้องสมุดส่วนกลางทันทีเรียบร้อยแล้ว!"
          : "บันทึกลงห้องสมุดส่วนตัวของคุณเรียบร้อยแล้ว"
      );
      router.refresh();
    } catch {
      setFormError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickShareUpdate(
    item: ResearchLibraryItemDto,
    next: { isShared: boolean; shareToMaster: boolean; shareToDoctoral: boolean }
  ) {
    if (next.isShared && !next.shareToMaster && !next.shareToDoctoral) {
      showToast("ต้องเลือกอย่างน้อย 1 กลุ่ม (ป.โท หรือ ป.เอก) หากเปิดแชร์");
      return;
    }
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/library/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "ไม่สามารถอัปเดตสิทธิ์การแชร์ได้");
        return;
      }
      const saved = data.item as ResearchLibraryItemDto;
      syncItemIntoState(saved);
      showToast(
        saved.isShared
          ? "เปิดแชร์เข้าห้องสมุดส่วนกลางแล้ว — แสดงผลทันที!"
          : "เปลี่ยนกลับเป็นส่วนตัว (เฉพาะฉัน) เรียบร้อยแล้ว"
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: ResearchLibraryItemDto) {
    if (
      !window.confirm(`ต้องการลบ "${item.title}" ออกจากห้องสมุดใช่หรือไม่?`)
    ) {
      return;
    }
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/library/${item.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMyItems((prev) => prev.filter((x) => x.id !== item.id));
        setSharedItems((prev) => prev.filter((x) => x.id !== item.id));
        showToast("ลบรายการเรียบร้อยแล้ว");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyToMyLibrary(item: ResearchLibraryItemDto) {
    setBusyId(item.id);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          url: item.url,
          authorsYear: item.authorsYear,
          category: item.category,
          tags: item.tags,
          summary: item.summary,
          isShared: false,
          shareToMaster: false,
          shareToDoctoral: false,
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        syncItemIntoState(data.item as ResearchLibraryItemDto);
        showToast("บันทึกเก็บเข้าห้องสมุดส่วนตัวของคุณเรียบร้อยแล้ว!");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  const mySavedUrls = useMemo(
    () => new Set(myItems.map((i) => i.url.trim().toLowerCase())),
    [myItems]
  );

  const mySharedCount = useMemo(
    () => myItems.filter((i) => i.isShared).length,
    [myItems]
  );

  const filteredMyItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myItems.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (myShareFilter === "PRIVATE" && item.isShared) return false;
      if (myShareFilter === "SHARED" && !item.isShared) return false;
      if (q) {
        const hay = [
          item.title,
          item.authorsYear,
          item.tags,
          item.summary,
          item.url,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myItems, search, categoryFilter, myShareFilter]);

  const filteredSharedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sharedItems.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (sharedCohortFilter === "MASTER" && !item.shareToMaster) return false;
      if (sharedCohortFilter === "DOCTORAL" && !item.shareToDoctoral)
        return false;
      if (q) {
        const hay = [
          item.title,
          item.authorsYear,
          item.tags,
          item.summary,
          item.url,
          item.owner.name,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sharedItems, search, categoryFilter, sharedCohortFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700">
            <Library className="h-3.5 w-3.5" />
            Personal &amp; Shared Research Library
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            ห้องสมุดงานวิจัยส่วนตัว &amp; ส่วนกลาง
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-2xl">
            เก็บรวบรวมลิงก์บทความวิจัย Paper, Dataset, วิทยานิพนธ์อ้างอิง และโน้ตสรุปไว้เป็นคลังส่วนตัวของคุณ พร้อมเลือกเปิดแชร์เฉพาะรายการที่ต้องการให้{" "}
            <strong>ป.โท</strong> และ/หรือ <strong>ป.เอก</strong> เพื่อแสดงในส่วนกลางของระบบได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={buildAiChatPromptUrl(
              isStudent
                ? "ช่วยค้นหาเอกสารในห้องสมุดวิจัยส่วนตัวและห้องสมุดส่วนกลาง แล้วจับคู่แนะนำว่า Paper หรือแหล่งอ้างอิงไหนที่เหมาะกับหัวข้อวิทยานิพนธ์และบทที่ฉันกำลังทำอยู่ พร้อมเหตุผลว่าควรนำไปใช้ตรงส่วนไหน"
                : "ช่วยสรุปและจัดกลุ่มเอกสารวิจัยที่มีอยู่ในห้องสมุดวิจัยส่วนกลางตอนนี้ พร้อมแนะนำว่าแต่ละกลุ่มเหมาะสำหรับนำไปแนะนำให้นักศึกษาใช้ในบทไหน"
            )}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            ให้ AI แนะนำ Paper จากห้องสมุด
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            เพิ่มลิงก์เอกสารวิจัย
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800 shadow-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Main Tabs + Summary Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setTab("MY")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
              tab === "MY"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <BookMarked className="h-4 w-4" />
            ห้องสมุดส่วนตัวของฉัน ({myItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("SHARED")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
              tab === "SHARED"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <Globe className="h-4 w-4" />
            ห้องสมุดวิจัยส่วนกลาง ({sharedItems.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium">
            ส่วนตัว:{" "}
            <strong className="text-slate-800 tabular-nums">
              {myItems.length - mySharedCount}
            </strong>
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
            แชร์เข้าส่วนกลางแล้ว:{" "}
            <strong className="tabular-nums">{mySharedCount}</strong>
          </span>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "MY"
                  ? "ค้นหาชื่อเอกสาร ผู้แต่ง/ปี แท็ก หรือโน้ตสรุป..."
                  : "ค้นหาชื่อเอกสาร แท็ก โน้ตสรุป หรือชื่อผู้แบ่งปัน..."
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(
                  e.target.value as "ALL" | ResearchLibraryCategory
                )
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">ทุกหมวดหมู่เอกสาร</option>
              {VALID_LIBRARY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {LIBRARY_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            {tab === "MY" ? (
              <select
                value={myShareFilter}
                onChange={(e) =>
                  setMyShareFilter(
                    e.target.value as "ALL" | "PRIVATE" | "SHARED"
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="ALL">ทุกสถานะการแชร์</option>
                <option value="PRIVATE">เฉพาะรายการส่วนตัว</option>
                <option value="SHARED">เฉพาะรายการที่แชร์ส่วนกลาง</option>
              </select>
            ) : !isStudent ? (
              <select
                value={sharedCohortFilter}
                onChange={(e) =>
                  setSharedCohortFilter(
                    e.target.value as "ALL" | "MASTER" | "DOCTORAL"
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="ALL">ทุกกลุ่มเป้าหมาย (ป.โท &amp; ป.เอก)</option>
                <option value="MASTER">แชร์ให้ ป.โท</option>
                <option value="DOCTORAL">แชร์ให้ ป.เอก</option>
              </select>
            ) : (
              <div className="flex h-full items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                <Users className="h-3.5 w-3.5 mr-1.5 text-indigo-600 shrink-0" />
                แสดงรายการที่แชร์ให้{" "}
                {getDegreeMeta(myDegree).short}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: MY PERSONAL LIBRARY */}
      {tab === "MY" && (
        <div className="space-y-3">
          {filteredMyItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-indigo-200 bg-white p-10 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <BookMarked className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  {myItems.length === 0
                    ? "ห้องสมุดส่วนตัวของคุณยังว่างอยู่"
                    : "ไม่พบเอกสารตามเงื่อนไขที่ค้นหา"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  เริ่มเก็บรวบรวมลิงก์งานวิจัยอ้างอิง Paper หรือ Dataset ที่ใช้อ่านประกอบวิทยานิพนธ์ไว้ที่นี่ และเลือกเปิดแชร์ให้เพื่อน ป.โท / ป.เอก ได้ทุกเมื่อ
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                เพิ่มลิงก์เอกสารวิจัยแรกของคุณ
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredMyItems.map((item) => {
                const catMeta = LIBRARY_CATEGORY_META[item.category];
                const shareMeta = getLibraryShareMeta(item);
                const tagList = parseLibraryTags(item.tags);
                const isBusy = busyId === item.id;

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm flex flex-col justify-between gap-4 transition-all ${
                      item.isShared
                        ? "border-emerald-200/90"
                        : "border-slate-200/90"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.badgeClass}`}
                          >
                            {catMeta.short}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${shareMeta.badgeClass}`}
                          >
                            {item.isShared ? (
                              <Globe className="h-2.5 w-2.5" />
                            ) : (
                              <Lock className="h-2.5 w-2.5" />
                            )}
                            {shareMeta.label}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatThaiDate(item.createdAt)}
                        </span>
                      </div>

                      <div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-start gap-1.5 text-sm sm:text-base font-bold text-slate-900 hover:text-indigo-700 leading-snug"
                        >
                          <span>{item.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 mt-1 shrink-0 text-slate-400 group-hover:text-indigo-600" />
                        </a>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {item.authorsYear && (
                            <span className="font-medium text-slate-600">
                              {item.authorsYear}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                            <Link2 className="h-2.5 w-2.5" />
                            {getUrlHostname(item.url)}
                          </span>
                        </div>
                      </div>

                      {item.summary && (
                        <p className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                          {item.summary}
                        </p>
                      )}

                      {tagList.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {tagList.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              <Tag className="h-2.5 w-2.5 text-slate-400" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Inline Quick Share Control + Actions */}
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isBusy}
                            checked={item.isShared}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              handleQuickShareUpdate(item, {
                                isShared: checked,
                                shareToMaster: checked
                                  ? item.shareToMaster ||
                                    myDegree === "MASTER" ||
                                    !isStudent
                                  : false,
                                shareToDoctoral: checked
                                  ? item.shareToDoctoral ||
                                    myDegree === "DOCTORAL" ||
                                    !isStudent
                                  : false,
                              });
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="inline-flex items-center gap-1">
                            <Share2 className="h-3.5 w-3.5 text-emerald-600" />
                            แชร์เข้าส่วนกลาง
                          </span>
                        </label>

                        {item.isShared && (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-800 cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={isBusy}
                                checked={item.shareToMaster}
                                onChange={(e) =>
                                  handleQuickShareUpdate(item, {
                                    isShared: true,
                                    shareToMaster: e.target.checked,
                                    shareToDoctoral: item.shareToDoctoral,
                                  })
                                }
                                className="h-3.5 w-3.5 rounded border-sky-300 text-sky-600 focus:ring-sky-500"
                              />
                              ป.โท
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fuchsia-800 cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={isBusy}
                                checked={item.shareToDoctoral}
                                onChange={(e) =>
                                  handleQuickShareUpdate(item, {
                                    isShared: true,
                                    shareToMaster: item.shareToMaster,
                                    shareToDoctoral: e.target.checked,
                                  })
                                }
                                className="h-3.5 w-3.5 rounded border-fuchsia-300 text-fuchsia-600 focus:ring-fuchsia-500"
                              />
                              ป.เอก
                            </label>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                        >
                          เปิดอ่านเอกสาร
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบ
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CENTRAL SHARED LIBRARY */}
      {tab === "SHARED" && (
        <div className="space-y-3">
          {filteredSharedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-200 bg-white p-10 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <Globe className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  ยังไม่มีเอกสารวิจัยที่เปิดแชร์ในส่วนกลาง
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  คุณสามารถเป็นคนแรกที่แบ่งปันบทความวิจัยหรือแหล่งความรู้ดีๆ เข้าห้องสมุดส่วนกลางได้ โดยกดปุ่ม &ldquo;เพิ่มลิงก์เอกสารวิจัย&rdquo; แล้วติ๊กเปิดแชร์ให้ ป.โท / ป.เอก
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-4 w-4" />
                แชร์ลิงก์งานวิจัยเข้าส่วนกลาง
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredSharedItems.map((item) => {
                const catMeta = LIBRARY_CATEGORY_META[item.category];
                const shareMeta = getLibraryShareMeta(item);
                const tagList = parseLibraryTags(item.tags);
                const isMine = item.ownerId === user.id;
                const alreadySaved = mySavedUrls.has(
                  item.url.trim().toLowerCase()
                );
                const isBusy = busyId === item.id;
                const ownerDeg =
                  item.owner.role === "STUDENT"
                    ? getDegreeMeta(item.owner.degreeLevel)
                    : null;

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-emerald-300 transition-all"
                  >
                    <div className="space-y-3">
                      {/* Contributor Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            name={item.owner.name}
                            avatarUrl={item.owner.avatarUrl}
                            role={item.owner.role}
                            degreeLevel={item.owner.degreeLevel}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {item.owner.name}
                                {isMine ? " (คุณ)" : ""}
                              </span>
                              {ownerDeg ? (
                                <span
                                  className={`rounded-full border px-1.5 py-0 text-[9px] font-semibold ${ownerDeg.badgeClass}`}
                                >
                                  {ownerDeg.short}
                                </span>
                              ) : (
                                <span
                                  className={`rounded-full border px-1.5 py-0 text-[9px] font-medium ${getRoleBadgeColor(
                                    item.owner.role
                                  )}`}
                                >
                                  {getRoleLabel(item.owner.role)}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400">
                              แชร์เมื่อ{" "}
                              {formatRelativeThaiTime(
                                item.sharedAt || item.updatedAt
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.badgeClass}`}
                          >
                            {catMeta.short}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${shareMeta.badgeClass}`}
                          >
                            {item.shareToMaster && item.shareToDoctoral
                              ? "ป.โท & ป.เอก"
                              : item.shareToMaster
                              ? "ป.โท"
                              : "ป.เอก"}
                          </span>
                        </div>
                      </div>

                      <div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-start gap-1.5 text-sm sm:text-base font-bold text-slate-900 hover:text-indigo-700 leading-snug"
                        >
                          <span>{item.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 mt-1 shrink-0 text-slate-400 group-hover:text-indigo-600" />
                        </a>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {item.authorsYear && (
                            <span className="font-medium text-slate-600">
                              {item.authorsYear}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                            <Link2 className="h-2.5 w-2.5" />
                            {getUrlHostname(item.url)}
                          </span>
                        </div>
                      </div>

                      {item.summary && (
                        <p className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                          {item.summary}
                        </p>
                      )}

                      {tagList.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {tagList.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              <Tag className="h-2.5 w-2.5 text-slate-400" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                      >
                        เปิดอ่านเอกสาร
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

                      <div className="flex items-center gap-1.5">
                        {!isMine &&
                          (alreadySaved ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                              <BookmarkCheck className="h-3.5 w-3.5" />
                              อยู่ในห้องสมุดฉันแล้ว
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCopyToMyLibrary(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                            >
                              <BookmarkPlus className="h-3.5 w-3.5" />
                              เก็บเข้าห้องสมุดฉัน
                            </button>
                          ))}

                        {isMine && (
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            แก้ไข
                          </button>
                        )}

                        {isAdmin && !isMine && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleQuickShareUpdate(item, {
                                isShared: false,
                                shareToMaster: false,
                                shareToDoctoral: false,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            title="ซ่อนออกจากห้องสมุดส่วนกลาง"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            ยกเลิกแชร์
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Library Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {editingId
                    ? "แก้ไขรายการเอกสารวิจัย"
                    : "เพิ่มลิงก์เอกสารวิจัยเข้าห้องสมุด"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveForm}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {formError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อบทความ / เอกสารงานวิจัย *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น Attention Is All You Need หรือ ชื่องานวิจัยภาษาไทย..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ลิงก์เอกสาร (URL) *
                </label>
                <input
                  type="text"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://arxiv.org/..., https://doi.org/..., Google Drive, IEEE, Scopus..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หมวดหมู่เอกสาร
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ResearchLibraryCategory)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                  >
                    {VALID_LIBRARY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {LIBRARY_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ผู้แต่ง / ปีที่พิมพ์ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={authorsYear}
                    onChange={(e) => setAuthorsYear(e.target.value)}
                    placeholder="เช่น Vaswani et al., 2017 หรือ สมชาย (2568)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คำสำคัญ / แท็ก (คั่นด้วยเครื่องหมายจุลภาค , ไม่บังคับ)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="เช่น LLM, การศึกษา, สถิติ, บทที่ 2"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  โน้ตสรุปย่อ / ประเด็นสำคัญที่ใช้ในงานวิจัย (ไม่บังคับ)
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="สรุปแนวคิด ระเบียบวิธี ผลการวิจัย หรือเหตุผลที่เก็บลิงก์นี้ไว้..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {/* Sharing & Cohort Selection Box */}
              <div
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  isShared
                    ? "border-emerald-300 bg-emerald-50/50"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isShared}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsShared(checked);
                      if (checked && !shareToMaster && !shareToDoctoral) {
                        setShareToMaster(myDegree === "MASTER" || !isStudent);
                        setShareToDoctoral(
                          myDegree === "DOCTORAL" || !isStudent
                        );
                      }
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      {isShared ? (
                        <Globe className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Lock className="h-4 w-4 text-amber-600" />
                      )}
                      {isShared
                        ? "แชร์ลิงก์นี้เข้าสู่ห้องสมุดส่วนกลางของระบบทันที"
                        : "เก็บไว้เฉพาะในห้องสมุดส่วนตัวของฉัน (ติ๊กเพื่อเปิดแชร์ส่วนกลาง)"}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {isShared
                        ? "เมื่อกดบันทึก ลิงก์นี้จะไปแสดงในส่วนกลางของระบบ (หน้าหลักและหน้าห้องสมุดส่วนกลาง) ให้กลุ่มที่เลือกเห็นได้ทันที"
                        : "ค่าเริ่มต้นเป็นส่วนตัว เห็นเฉพาะคุณคนเดียวเท่านั้น"}
                    </p>
                  </div>
                </label>

                {isShared && (
                  <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        เลือกกลุ่มที่อนุญาตให้เห็นลิงก์นี้ *
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShareToMaster(true);
                          setShareToDoctoral(true);
                        }}
                        className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        เลือกทั้งหมด (ทุกคนในระบบ)
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${
                          shareToMaster
                            ? "border-sky-400 bg-sky-50/70 text-sky-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={shareToMaster}
                          onChange={(e) => setShareToMaster(e.target.checked)}
                          className="h-4 w-4 rounded border-sky-300 text-sky-600 focus:ring-sky-500"
                        />
                        <div>
                          <p className="text-xs font-bold">ปริญญาโท (ป.โท)</p>
                          <p className="text-[10px] text-slate-500">
                            นักศึกษา ป.โท ทุกคนเห็นได้
                          </p>
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${
                          shareToDoctoral
                            ? "border-fuchsia-400 bg-fuchsia-50/70 text-fuchsia-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={shareToDoctoral}
                          onChange={(e) => setShareToDoctoral(e.target.checked)}
                          className="h-4 w-4 rounded border-fuchsia-300 text-fuchsia-600 focus:ring-fuchsia-500"
                        />
                        <div>
                          <p className="text-xs font-bold">ปริญญาเอก (ป.เอก)</p>
                          <p className="text-[10px] text-slate-500">
                            นักศึกษา ป.เอก ทุกคนเห็นได้
                          </p>
                        </div>
                      </label>
                    </div>

                    <p className="text-[10px] text-slate-400">
                      หมายเหตุ: อาจารย์ที่ปรึกษาและผู้ดูแลระบบสามารถเห็นเอกสารที่เปิดแชร์ในส่วนกลางได้ทุกกลุ่ม
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving
                    ? "กำลังบันทึก..."
                    : editingId
                    ? "บันทึกการแก้ไข"
                    : isShared
                    ? "บันทึกและแชร์เข้าส่วนกลาง"
                    : "บันทึกลงห้องสมุดส่วนตัว"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
