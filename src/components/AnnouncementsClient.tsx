"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  AlertCircle,
  BookMarked,
  CalendarDays,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Link2,
  Megaphone,
  Pin,
  PinOff,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  AnnouncementCategory,
  AnnouncementItem,
  AuthUser,
  TargetDegree,
} from "@/types/thesis";
import {
  formatThaiDateTime,
  getTargetDegreeMeta,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";

interface AnnouncementsClientProps {
  user: AuthUser;
  initialAnnouncements: AnnouncementItem[];
}

export const ANNOUNCEMENT_CATEGORIES: Record<
  AnnouncementCategory,
  {
    label: string;
    badgeClass: string;
    icon: typeof Megaphone;
  }
> = {
  ANNOUNCEMENT: {
    label: "ข่าวสาร / ประกาศ",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: Megaphone,
  },
  FORM: {
    label: "แบบฟอร์ม / เอกสาร",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: FileText,
  },
  RESOURCE: {
    label: "คู่มือ / แหล่งเรียนรู้",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    icon: BookMarked,
  },
  SCHEDULE: {
    label: "กำหนดการ / นัดหมาย",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    icon: CalendarDays,
  },
};

function getHostname(url?: string | null): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function AnnouncementsClient({
  user,
  initialAnnouncements,
}: AnnouncementsClientProps) {
  const [items, setItems] = useState<AnnouncementItem[]>(initialAnnouncements);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AnnouncementItem | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    url: "",
    urlLabel: "",
    category: "ANNOUNCEMENT" as AnnouncementCategory,
    targetDegree: "ALL" as TargetDegree,
    isPinned: false,
  });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const canPost =
    user.role === "ADMIN" ||
    user.role === "ADVISOR" ||
    user.role === "CO_ADVISOR";

  const canModifyItem = (item: AnnouncementItem) =>
    user.role === "ADMIN" ||
    user.role === "ADVISOR" ||
    (user.role === "CO_ADVISOR" && item.author.id === user.id);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  function sortItems(list: AnnouncementItem[]): AnnouncementItem[] {
    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = [
          item.title,
          item.description,
          item.url || "",
          item.urlLabel || "",
          item.author.name,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, categoryFilter]);

  function openCreateModal() {
    setEditingItem(null);
    setForm({
      title: "",
      description: "",
      url: "",
      urlLabel: "",
      category: "ANNOUNCEMENT",
      targetDegree: "ALL",
      isPinned: false,
    });
    setModalOpen(true);
  }

  function openEditModal(item: AnnouncementItem) {
    setEditingItem(item);
    setForm({
      title: item.title,
      description: item.description,
      url: item.url || "",
      urlLabel: item.urlLabel || "",
      category: item.category,
      targetDegree: item.targetDegree || "ALL",
      isPinned: item.isPinned,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const endpoint = editingItem
        ? `/api/announcements/${editingItem.id}`
        : "/api/announcements";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถบันทึกข้อมูลได้");
        return;
      }

      if (editingItem) {
        setItems((prev) =>
          sortItems(
            prev.map((it) =>
              it.id === data.announcement.id ? data.announcement : it
            )
          )
        );
        showToast("success", "แก้ไขข่าวสารและลิงก์เรียบร้อยแล้ว");
      } else {
        setItems((prev) => sortItems([data.announcement, ...prev]));
        showToast("success", "เผยแพร่ข่าวสารและลิงก์เรียบร้อยแล้ว");
      }
      setModalOpen(false);
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePin(item: AnnouncementItem) {
    const res = await fetch(`/api/announcements/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !item.isPinned }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("error", data.error || "ไม่สามารถเปลี่ยนสถานะปักหมุดได้");
      return;
    }
    setItems((prev) =>
      sortItems(
        prev.map((it) =>
          it.id === data.announcement.id ? data.announcement : it
        )
      )
    );
  }

  async function handleDelete(item: AnnouncementItem) {
    if (!window.confirm(`ยืนยันการลบข่าวสาร "${item.title}"?`)) return;
    const res = await fetch(`/api/announcements/${item.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showToast("error", data.error || "ไม่สามารถลบข่าวสารได้");
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    showToast("success", "ลบข่าวสารเรียบร้อยแล้ว");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Megaphone className="h-3.5 w-3.5" />
            Announcements & Resource Links
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            ข่าวสารประชาสัมพันธ์ & ศูนย์รวมลิงก์สำคัญ
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            ประกาศจากอาจารย์ แบบฟอร์มวิทยานิพนธ์ คู่มือ และลิงก์เครื่องมือที่นักศึกษาสามารถคลิกใช้งานได้ทันที
          </p>
        </div>

        {canPost && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            เพิ่มข่าวสาร / ลิงก์ URL
          </button>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search + Category Filter */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาหัวข้อข่าวสาร, รายละเอียด, หรือลิงก์..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              categoryFilter === "ALL"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            ทั้งหมด ({items.length})
          </button>
          {(
            Object.entries(ANNOUNCEMENT_CATEGORIES) as [
              AnnouncementCategory,
              (typeof ANNOUNCEMENT_CATEGORIES)[AnnouncementCategory],
            ][]
          ).map(([key, meta]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === key
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {meta.label}
            </button>
          ))}
        </div>
      </div>

      {/* Announcements List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Megaphone className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-slate-800">
            {items.length === 0
              ? "ยังไม่มีข่าวสารประชาสัมพันธ์หรือลิงก์ในระบบ"
              : "ไม่พบข่าวสารที่ตรงกับคำค้นหา"}
          </p>
          <p className="text-sm text-slate-500">
            {canPost && items.length === 0
              ? "กดปุ่ม 'เพิ่มข่าวสาร / ลิงก์ URL' เพื่อลงประกาศ แนบลิงก์เอกสาร Google Drive แบบฟอร์ม หรือลิงก์ประชุมให้นักศึกษาใช้งาน"
              : "ข่าวสารและลิงก์ที่อาจารย์ประกาศจะแสดงที่นี่"}
          </p>
          {canPost && items.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              เพิ่มข่าวสาร / ลิงก์แรก
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const cat =
              ANNOUNCEMENT_CATEGORIES[item.category] ||
              ANNOUNCEMENT_CATEGORIES.ANNOUNCEMENT;
            const Icon = cat.icon;
            const modifiable = canModifyItem(item);

            return (
              <article
                key={item.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm flex flex-col justify-between gap-4 transition-all hover:shadow-md ${
                  item.isPinned
                    ? "border-indigo-300 ring-1 ring-indigo-100"
                    : "border-slate-200/80"
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges & Controls */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <Pin className="h-3 w-3" />
                          ปักหมุด
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}
                      >
                        <Icon className="h-3 w-3" />
                        {cat.label}
                      </span>
                      {canPost && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            getTargetDegreeMeta(item.targetDegree).badgeClass
                          }`}
                        >
                          {getTargetDegreeMeta(item.targetDegree).label}
                        </span>
                      )}
                    </div>

                    {modifiable && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(item)}
                          title={item.isPinned ? "เลิกปักหมุด" : "ปักหมุดไว้บนสุด"}
                          className={`rounded-lg p-1.5 transition-colors ${
                            item.isPinned
                              ? "text-indigo-600 bg-indigo-50 hover:bg-indigo-100"
                              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          }`}
                        >
                          {item.isPinned ? (
                            <PinOff className="h-3.5 w-3.5" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="แก้ไข"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="ลบ"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h2 className="text-base font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Clickable URL Card */}
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3.5 py-2.5 hover:bg-indigo-100/70 transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                          <Link2 className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-indigo-900 truncate">
                            {item.urlLabel || "เปิดลิงก์ใช้งาน"}
                          </p>
                          <p className="text-[11px] text-indigo-600/80 truncate">
                            {getHostname(item.url)}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </a>
                  )}
                </div>

                {/* Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-slate-700">
                      {item.author.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0 text-[10px] font-medium ${getRoleBadgeColor(
                        item.author.role
                      )}`}
                    >
                      {getRoleLabel(item.author.role)}
                    </span>
                  </div>
                  <span>{formatThaiDateTime(item.createdAt)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 my-8 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingItem
                  ? "แก้ไขข่าวสาร / ลิงก์ URL"
                  : "เพิ่มข่าวสารประชาสัมพันธ์ / ลิงก์ URL"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  หัวข้อข่าวสาร / ชื่อเอกสาร *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="เช่น Template เล่มวิทยานิพนธ์ 2569 หรือ กำหนดการสอบโครงร่าง"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หมวดหมู่
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as AnnouncementCategory,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ANNOUNCEMENT">ข่าวสาร / ประกาศ</option>
                    <option value="FORM">แบบฟอร์ม / เอกสาร</option>
                    <option value="RESOURCE">คู่มือ / แหล่งเรียนรู้</option>
                    <option value="SCHEDULE">กำหนดการ / นัดหมาย</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    กลุ่มนักศึกษาที่มองเห็นประกาศนี้
                  </label>
                  <select
                    value={form.targetDegree}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        targetDegree: e.target.value as TargetDegree,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ALL">ทุกหลักสูตร (ป.โท & ป.เอก)</option>
                    <option value="MASTER">เฉพาะนักศึกษา ป.โท</option>
                    <option value="DOCTORAL">เฉพาะนักศึกษา ป.เอก</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ลิงก์ URL ปลายทาง (Google Drive, Docs, Form, Zoom, เว็บไซต์ ฯลฯ)
                </label>
                <input
                  type="text"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ข้อความบนปุ่มลิงก์ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={form.urlLabel}
                  onChange={(e) =>
                    setForm({ ...form, urlLabel: e.target.value })
                  }
                  placeholder="เช่น ดาวน์โหลดแบบฟอร์ม, เปิด Google Drive, เข้าห้องประชุม"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รายละเอียดเพิ่มเติม
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="อธิบายรายละเอียด กำหนดส่ง หรือวิธีใช้งานลิงก์นี้ให้นักศึกษา..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) =>
                    setForm({ ...form, isPinned: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-semibold text-slate-700">
                  ปักหมุดข่าวสารนี้ไว้ด้านบนสุดของหน้า Dashboard
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving
                    ? "กำลังบันทึก..."
                    : editingItem
                    ? "บันทึกการแก้ไข"
                    : "เผยแพร่ข่าวสาร"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
