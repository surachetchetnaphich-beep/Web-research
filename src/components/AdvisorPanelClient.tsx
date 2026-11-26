"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  NotebookPen,
  Plus,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type {
  AuthUser,
  ManagedUser,
  ThesisItem,
  UserRole,
} from "@/types/thesis";
import {
  CHAPTER_LABELS,
  calculateAverageProgress,
  formatThaiDateTime,
  getProgressColor,
  getProgressTextColor,
  getStatusMeta,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import { OverallProgressBadge } from "@/components/ProgressBars";

interface AdvisorPanelClientProps {
  currentUser: AuthUser;
  initialTheses: ThesisItem[];
  initialUsers: ManagedUser[];
  initialSelectedThesisId?: string;
  initialTab?: string;
}

type TabKey = "progress" | "students" | "users";

export default function AdvisorPanelClient({
  currentUser,
  initialTheses,
  initialUsers,
  initialSelectedThesisId,
  initialTab,
}: AdvisorPanelClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>(
    initialTab === "students" || initialTab === "users" ? initialTab : "progress"
  );
  const [theses, setTheses] = useState<ThesisItem[]>(initialTheses);
  const [users, setUsers] = useState<ManagedUser[]>(initialUsers);

  // Toast feedback
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const coAdvisors = useMemo(
    () => users.filter((u) => u.role === "CO_ADVISOR"),
    [users]
  );

  // =========================================================================
  // TAB 1: Progress & Meeting Notes Editor
  // =========================================================================
  const defaultThesisId =
    (initialSelectedThesisId &&
      theses.some((t) => t.id === initialSelectedThesisId) &&
      initialSelectedThesisId) ||
    theses[0]?.id ||
    "";

  const [selectedId, setSelectedId] = useState<string>(defaultThesisId);
  const [studentSearch, setStudentSearch] = useState("");
  const selectedThesis = useMemo(
    () => theses.find((t) => t.id === selectedId) || theses[0] || null,
    [theses, selectedId]
  );

  const [chapters, setChapters] = useState({
    chapter1: selectedThesis?.chapter1 ?? 0,
    chapter2: selectedThesis?.chapter2 ?? 0,
    chapter3: selectedThesis?.chapter3 ?? 0,
    chapter4: selectedThesis?.chapter4 ?? 0,
    chapter5: selectedThesis?.chapter5 ?? 0,
  });
  const [nextAction, setNextAction] = useState(selectedThesis?.nextAction ?? "");
  const [status, setStatus] = useState(selectedThesis?.status ?? "ON_TRACK");
  const [coAdvisorId, setCoAdvisorId] = useState(
    selectedThesis?.coAdvisorId ?? ""
  );
  const [meetingNoteSummary, setMeetingNoteSummary] = useState("");
  const [savingProgress, setSavingProgress] = useState(false);

  function selectStudentForProgress(t: ThesisItem) {
    setSelectedId(t.id);
    setChapters({
      chapter1: t.chapter1,
      chapter2: t.chapter2,
      chapter3: t.chapter3,
      chapter4: t.chapter4,
      chapter5: t.chapter5,
    });
    setNextAction(t.nextAction);
    setStatus(t.status);
    setCoAdvisorId(t.coAdvisorId || "");
    setMeetingNoteSummary("");
  }

  const liveAverage = calculateAverageProgress(chapters);

  const filteredSidebarTheses = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return theses;
    return theses.filter(
      (t) =>
        t.student.name.toLowerCase().includes(q) ||
        (t.student.studentCode || "").toLowerCase().includes(q) ||
        t.titleTh.toLowerCase().includes(q)
    );
  }, [theses, studentSearch]);

  async function handleSaveProgress(e: FormEvent) {
    e.preventDefault();
    if (!selectedThesis) return;
    setSavingProgress(true);
    try {
      const res = await fetch(`/api/theses/${selectedThesis.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...chapters,
          nextAction,
          status,
          coAdvisorId: coAdvisorId || null,
          meetingNoteSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถบันทึกความคืบหน้าได้");
        return;
      }

      setTheses((prev) =>
        prev.map((item) => (item.id === data.thesis.id ? data.thesis : item))
      );
      setMeetingNoteSummary("");
      showToast(
        "success",
        `บันทึกความคืบหน้าของ ${data.thesis.student.name} เรียบร้อยแล้ว (${formatThaiDateTime(
          data.thesis.lastAdvisorUpdate
        )})`
      );
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์");
    } finally {
      setSavingProgress(false);
    }
  }

  // =========================================================================
  // TAB 2: Manage Students (Add / Edit / Delete)
  // =========================================================================
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingThesis, setEditingThesis] = useState<ThesisItem | null>(null);
  const [studentForm, setStudentForm] = useState({
    name: "",
    email: "",
    password: "",
    studentCode: "",
    coAdvisorId: "",
    titleTh: "",
    titleEn: "",
    researchArea: "",
    ideaSummary: "",
    methodology: "",
    nextAction: "",
  });
  const [savingStudent, setSavingStudent] = useState(false);

  function openAddStudentModal() {
    setEditingThesis(null);
    setStudentForm({
      name: "",
      email: "",
      password: "password123",
      studentCode: "",
      coAdvisorId: coAdvisors[0]?.id || "",
      titleTh: "",
      titleEn: "",
      researchArea: "AI & Data Science",
      ideaSummary: "",
      methodology: "",
      nextAction: "ส่งโครงร่างหัวข้อวิทยานิพนธ์เบื้องต้นในสัปดาห์หน้า",
    });
    setStudentModalOpen(true);
  }

  function openEditStudentModal(t: ThesisItem) {
    setEditingThesis(t);
    setStudentForm({
      name: t.student.name,
      email: t.student.email,
      password: "",
      studentCode: t.student.studentCode || "",
      coAdvisorId: t.coAdvisorId || "",
      titleTh: t.titleTh,
      titleEn: t.titleEn || "",
      researchArea: t.researchArea,
      ideaSummary: t.ideaSummary,
      methodology: t.methodology,
      nextAction: t.nextAction,
    });
    setStudentModalOpen(true);
  }

  async function refreshUsersList() {
    const res = await fetch("/api/users");
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
    }
  }

  async function handleSaveStudentForm(e: FormEvent) {
    e.preventDefault();
    setSavingStudent(true);
    try {
      if (editingThesis) {
        const res = await fetch(`/api/theses/${editingThesis.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: studentForm.name,
            email: studentForm.email,
            studentCode: studentForm.studentCode,
            newPassword: studentForm.password || undefined,
            coAdvisorId: studentForm.coAdvisorId || null,
            titleTh: studentForm.titleTh,
            titleEn: studentForm.titleEn,
            researchArea: studentForm.researchArea,
            ideaSummary: studentForm.ideaSummary,
            methodology: studentForm.methodology,
            nextAction: studentForm.nextAction,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast("error", data.error || "ไม่สามารถแก้ไขข้อมูลนักศึกษาได้");
          return;
        }
        setTheses((prev) =>
          prev.map((item) => (item.id === data.thesis.id ? data.thesis : item))
        );
        if (selectedId === data.thesis.id) {
          selectStudentForProgress(data.thesis);
        }
        await refreshUsersList();
        setStudentModalOpen(false);
        showToast("success", `อัปเดตข้อมูล ${data.thesis.student.name} สำเร็จ`);
      } else {
        const res = await fetch("/api/theses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...studentForm,
            coAdvisorId: studentForm.coAdvisorId || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast("error", data.error || "ไม่สามารถเพิ่มนักศึกษาได้");
          return;
        }
        setTheses((prev) => [...prev, data.thesis]);
        await refreshUsersList();
        setStudentModalOpen(false);
        showToast("success", `เพิ่มนักศึกษา ${data.thesis.student.name} เรียบร้อยแล้ว`);
      }
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleDeleteStudent(t: ThesisItem) {
    if (
      !window.confirm(
        `ยืนยันการลบนักศึกษา "${t.student.name}" และข้อมูลวิทยานิพนธ์ทั้งหมด? การดำเนินการนี้ไม่สามารถย้อนกลับได้`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/theses/${t.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showToast("error", data.error || "ไม่สามารถลบข้อมูลได้");
      return;
    }

    const remaining = theses.filter((item) => item.id !== t.id);
    setTheses(remaining);
    if (selectedId === t.id && remaining.length > 0) {
      selectStudentForProgress(remaining[0]);
    }
    await refreshUsersList();
    showToast("success", `ลบข้อมูลของ ${t.student.name} ออกจากระบบแล้ว`);
  }

  // =========================================================================
  // TAB 3: User & Role Management (Co-Advisors / Admins)
  // =========================================================================
  const [newUserForm, setNewUserForm] = useState({
    name: "",
    email: "",
    password: "password123",
    role: "CO_ADVISOR" as UserRole,
    department: "ภาควิชาวิทยาการคอมพิวเตอร์และเทคโนโลยีสารสนเทศ",
  });
  const [creatingUser, setCreatingUser] = useState(false);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUserForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถสร้างบัญชีผู้ใช้ได้");
        return;
      }
      await refreshUsersList();
      setNewUserForm({
        name: "",
        email: "",
        password: "password123",
        role: "CO_ADVISOR",
        department: "ภาควิชาวิทยาการคอมพิวเตอร์และเทคโนโลยีสารสนเทศ",
      });
      showToast(
        "success",
        `สร้างบัญชี ${data.user.name} (${getRoleLabel(data.user.role)}) สำเร็จ`
      );
    } catch {
      showToast("error", "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleRoleChange(userId: string, newRole: UserRole) {
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("error", data.error || "ไม่สามารถเปลี่ยนสิทธิ์ผู้ใช้ได้");
      return;
    }
    await refreshUsersList();
    showToast("success", `ปรับสิทธิ์ของ ${data.user.name} เรียบร้อยแล้ว`);
  }

  async function handleDeleteUser(u: ManagedUser) {
    if (!window.confirm(`ยืนยันการลบบัญชีผู้ใช้ "${u.name}" (${u.email})?`)) {
      return;
    }
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast("error", data.error || "ไม่สามารถลบบัญชีได้");
      return;
    }
    await refreshUsersList();
    setTheses((prev) => prev.filter((t) => t.studentId !== u.id));
    showToast("success", `ลบบัญชี ${u.name} แล้ว`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Shield className="h-3.5 w-3.5" />
            Advisor Management Panel
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            แผงจัดการสำหรับอาจารย์ที่ปรึกษาหลัก
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            ปรับเปอร์เซ็นต์ความคืบหน้าบทที่ 1–5 บันทึกการให้คำปรึกษา จัดการรายชื่อนักศึกษา และสร้างบัญชี Co-Advisor
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("progress")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === "progress"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            อัปเดตความคืบหน้า
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("students")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === "students"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="h-4 w-4" />
            นักศึกษา ({theses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === "users"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Co-Advisor & ผู้ใช้ ({users.length})
          </button>
        </div>
      </div>

      {/* Global Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${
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
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: PROGRESS & MEETING NOTES                                   */}
      {/* ================================================================= */}
      {activeTab === "progress" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Student Selector Sidebar */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                เลือกนักศึกษา ({theses.length} คน)
              </h2>
              <button
                type="button"
                onClick={openAddStudentModal}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่ม
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="ค้นหาชื่อหรือรหัสนักศึกษา..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 max-h-[600px] overflow-y-auto pr-1">
              {filteredSidebarTheses.map((t) => {
                const active = selectedThesis?.id === t.id;
                const st = getStatusMeta(t.status);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectStudentForProgress(t)}
                    className={`w-full text-left rounded-xl border p-3 transition-all ${
                      active
                        ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/30"
                        : "border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${st.dotClass}`}
                        />
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {t.student.name}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-bold tabular-nums ${getProgressTextColor(
                          t.averageProgress
                        )}`}
                      >
                        {t.averageProgress}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                      {t.titleTh}
                    </p>
                    <div className="mt-1.5 h-1 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${getProgressColor(
                          t.averageProgress
                        )}`}
                        style={{ width: `${t.averageProgress}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Progress Editor Main Panel */}
          <div className="lg:col-span-8 space-y-6">
            {!selectedThesis ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                ยังไม่มีนักศึกษาในระบบ กรุณาเพิ่มนักศึกษาใหม่
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleSaveProgress}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-6"
                >
                  {/* Selected Student Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">
                          {selectedThesis.student.name}
                        </h2>
                        {selectedThesis.student.studentCode && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 tabular-nums">
                            {selectedThesis.student.studentCode}
                          </span>
                        )}
                        <Link
                          href={`/students/${selectedThesis.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          เปิดหน้ารายละเอียด <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {selectedThesis.titleTh}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-400">
                        <CalendarClock className="h-3.5 w-3.5" />
                        อัปเดตล่าสุด:{" "}
                        {formatThaiDateTime(selectedThesis.lastAdvisorUpdate)}
                      </p>
                    </div>
                    <OverallProgressBadge value={liveAverage} />
                  </div>

                  {/* Chapter 1-5 Sliders & Number Inputs */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        ปรับเปอร์เซ็นต์ความคืบหน้า บทที่ 1–5 (0% – 100%)
                      </h3>
                      <span className="text-xs text-slate-500">
                        เลื่อนแถบหรือพิมพ์ตัวเลขได้ทันที
                      </span>
                    </div>

                    <div className="space-y-3.5">
                      {CHAPTER_LABELS.map((ch) => {
                        const val = chapters[ch.key];
                        return (
                          <div
                            key={ch.key}
                            className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <label className="text-xs sm:text-sm font-semibold text-slate-800">
                                {ch.full}
                              </label>
                              <div className="flex items-center gap-1.5">
                                {[0, 25, 50, 75, 100].map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() =>
                                      setChapters((prev) => ({
                                        ...prev,
                                        [ch.key]: preset,
                                      }))
                                    }
                                    className={`hidden sm:inline-block rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                      val === preset
                                        ? "bg-indigo-600 text-white"
                                        : "bg-white border border-slate-200 text-slate-500 hover:border-indigo-300"
                                    }`}
                                  >
                                    {preset}%
                                  </button>
                                ))}
                                <div className="relative flex items-center">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={val}
                                    onChange={(e) => {
                                      const n = Math.max(
                                        0,
                                        Math.min(100, Number(e.target.value) || 0)
                                      );
                                      setChapters((prev) => ({
                                        ...prev,
                                        [ch.key]: n,
                                      }));
                                    }}
                                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right text-sm font-bold text-indigo-700 tabular-nums focus:border-indigo-500 focus:outline-none"
                                  />
                                  <span className="ml-1 text-xs font-semibold text-slate-500">
                                    %
                                  </span>
                                </div>
                              </div>
                            </div>

                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={val}
                              onChange={(e) =>
                                setChapters((prev) => ({
                                  ...prev,
                                  [ch.key]: Number(e.target.value),
                                }))
                              }
                              className="thesis-slider w-full cursor-pointer"
                              style={{
                                background: `linear-gradient(to right, #4f46e5 0%, #4f46e5 ${val}%, #e2e8f0 ${val}%, #e2e8f0 100%)`,
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Status & Co-Advisor Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        สถานะความก้าวหน้า
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="ON_TRACK">ตามแผนที่กำหนด (On Track)</option>
                        <option value="NEEDS_ATTENTION">
                          ต้องติดตามใกล้ชิด (Needs Attention)
                        </option>
                        <option value="AT_RISK">ล่าช้ากว่าแผน (At Risk)</option>
                        <option value="COMPLETED">
                          พร้อมสอบ / เสร็จสมบูรณ์ (Completed)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        อาจารย์ที่ปรึกษาร่วมที่ดูแล (Co-Advisor)
                      </label>
                      <select
                        value={coAdvisorId}
                        onChange={(e) => setCoAdvisorId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="">-- ยังไม่ระบุอาจารย์ที่ปรึกษาร่วม --</option>
                        {coAdvisors.map((ca) => (
                          <option key={ca.id} value={ca.id}>
                            {ca.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Next Action */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-800 mb-1.5">
                      <ClipboardList className="h-4 w-4" />
                      สิ่งที่ต้องเตรียมในครั้งต่อไป (Next Action / Preparation)
                    </label>
                    <textarea
                      rows={3}
                      value={nextAction}
                      onChange={(e) => setNextAction(e.target.value)}
                      placeholder="ระบุงาน เอกสาร ผลการทดลอง หรือสิ่งที่นักศึกษาต้องเตรียมมาพบอาจารย์ครั้งถัดไป..."
                      className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3.5 py-2.5 text-sm text-slate-800 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>

                  {/* Meeting Notes */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-1.5">
                      <NotebookPen className="h-4 w-4 text-indigo-600" />
                      บันทึกการให้คำปรึกษาครั้งนี้ (Meeting Notes — ไม่บังคับ)
                    </label>
                    <textarea
                      rows={3}
                      value={meetingNoteSummary}
                      onChange={(e) => setMeetingNoteSummary(e.target.value)}
                      placeholder="หากกรอกช่องนี้ ระบบจะบันทึกเป็นประวัติการให้คำปรึกษาพร้อมวันที่ เวลา และค่าเฉลี่ย % อัตโนมัติ..."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500">
                      ระบบจะอัปเดตวันและเวลาล่าสุด (Last Updated) ให้อัตโนมัติเมื่อกดบันทึก
                    </span>
                    <button
                      type="submit"
                      disabled={savingProgress}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                      <Save className="h-4 w-4" />
                      {savingProgress
                        ? "กำลังบันทึก..."
                        : "บันทึกความคืบหน้า & อัปเดตเวลา"}
                    </button>
                  </div>
                </form>

                {/* Past Meeting Notes */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">
                    ประวัติการให้คำปรึกษาของ {selectedThesis.student.name} (
                    {selectedThesis.meetingNotes?.length ?? 0} ครั้ง)
                  </h3>
                  {!selectedThesis.meetingNotes ||
                  selectedThesis.meetingNotes.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      ยังไม่มีประวัติบันทึกการให้คำปรึกษา
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedThesis.meetingNotes.map((mn) => (
                        <div
                          key={mn.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-1"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-indigo-700">
                              {formatThaiDateTime(mn.meetingDate)}
                            </span>
                            <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700 tabular-nums">
                              เฉลี่ย {mn.snapshotAvg}%
                            </span>
                          </div>
                          <p className="text-sm text-slate-700">{mn.summary}</p>
                          {mn.nextAction && (
                            <p className="text-xs text-amber-800">
                              <strong>Next Action:</strong> {mn.nextAction}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: MANAGE STUDENTS                                            */}
      {/* ================================================================= */}
      {activeTab === "students" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                รายชื่อนักศึกษาปริญญาโททั้งหมด ({theses.length} คน)
              </h2>
              <p className="text-xs text-slate-500">
                เพิ่มนักศึกษาใหม่ แก้ไขหัวข้อวิจัย มอบหมาย Co-Advisor หรือลบรายชื่อออกจากกลุ่ม
              </p>
            </div>
            <button
              type="button"
              onClick={openAddStudentModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              เพิ่มนักศึกษาใหม่
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4">รหัส / ชื่อนักศึกษา</th>
                    <th className="py-3.5 px-4">หัวข้อวิทยานิพนธ์ & สาขา</th>
                    <th className="py-3.5 px-4">อาจารย์ที่ปรึกษาร่วม</th>
                    <th className="py-3.5 px-3 text-center">เฉลี่ยรวม</th>
                    <th className="py-3.5 px-4 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {theses.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-sm text-slate-900">
                          {t.student.name}
                        </p>
                        <p className="text-slate-500">
                          {t.student.studentCode || "-"} · {t.student.email}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <p className="font-medium text-slate-800 line-clamp-2">
                          {t.titleTh}
                        </p>
                        <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          {t.researchArea}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {t.coAdvisor ? t.coAdvisor.name : "-"}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-sm font-bold text-indigo-700 tabular-nums">
                          {t.averageProgress}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              selectStudentForProgress(t);
                              setActiveTab("progress");
                            }}
                            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            ปรับ %
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStudentModal(t)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(t)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบ
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: USER & CO-ADVISOR MANAGEMENT                               */}
      {/* ================================================================= */}
      {activeTab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Co-Advisor / Admin Form */}
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4"
          >
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <UserPlus className="h-4 w-4 text-teal-600" />
                สร้างบัญชีอาจารย์ที่ปรึกษาร่วม / ผู้ใช้
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                สร้างบัญชีให้ Co-Advisor หรือผู้ดูแลร่วมเข้ามาดูความคืบหน้าและให้ข้อเสนอแนะได้ทันที
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อ-นามสกุล (พร้อมตำแหน่งทางวิชาการ)
              </label>
              <input
                type="text"
                required
                value={newUserForm.name}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, name: e.target.value })
                }
                placeholder="เช่น ผศ.ดร.สุรชัย วิจัยดี"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                อีเมลสำหรับเข้าสู่ระบบ
              </label>
              <input
                type="email"
                required
                value={newUserForm.email}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, email: e.target.value })
                }
                placeholder="coadvisor@university.ac.th"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                รหัสผ่านเริ่มต้น (อย่างน้อย 6 ตัวอักษร)
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={newUserForm.password}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, password: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ระดับสิทธิ์ (Role)
              </label>
              <select
                value={newUserForm.role}
                onChange={(e) =>
                  setNewUserForm({
                    ...newUserForm,
                    role: e.target.value as UserRole,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="CO_ADVISOR">
                  อาจารย์ที่ปรึกษาร่วม (Co-Advisor)
                </option>
                <option value="ADVISOR">
                  อาจารย์ที่ปรึกษาหลัก / ผู้ดูแลระบบ (Advisor)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ภาควิชา / หน่วยงาน
              </label>
              <input
                type="text"
                value={newUserForm.department}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, department: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={creatingUser}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              {creatingUser ? "กำลังสร้างบัญชี..." : "สร้างบัญชีผู้ใช้"}
            </button>
          </form>

          {/* All Users Table */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                บัญชีผู้ใช้ทั้งหมดในระบบ ({users.length} บัญชี)
              </h2>
              <p className="text-xs text-slate-500">
                จัดการสิทธิ์ผู้ใช้งานแต่ละระดับ (อาจารย์ที่ปรึกษาหลัก, อาจารย์ที่ปรึกษาร่วม, นักศึกษา)
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ชื่อ-นามสกุล / อีเมล</th>
                    <th className="py-3 px-4">สิทธิ์การใช้งาน</th>
                    <th className="py-3 px-4">รายละเอียด</th>
                    <th className="py-3 px-4 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="rounded-full bg-indigo-100 px-2 py-0 text-[10px] font-semibold text-indigo-700">
                                คุณ
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          {isSelf ? (
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoleBadgeColor(
                                u.role
                              )}`}
                            >
                              {getRoleLabel(u.role)}
                            </span>
                          ) : (
                            <select
                              value={u.role}
                              onChange={(e) =>
                                handleRoleChange(u.id, e.target.value as UserRole)
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                            >
                              <option value="ADVISOR">
                                อาจารย์ที่ปรึกษาหลัก (Admin)
                              </option>
                              <option value="CO_ADVISOR">
                                อาจารย์ที่ปรึกษาร่วม (Co-Advisor)
                              </option>
                              <option value="STUDENT">นักศึกษา (Student)</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {u.role === "CO_ADVISOR" && (
                            <span>
                              ดูแลนักศึกษา {u._count?.coAdvisedTheses ?? 0} คน ·{" "}
                              {u._count?.comments ?? 0} ข้อเสนอแนะ
                            </span>
                          )}
                          {u.role === "STUDENT" && (
                            <span>รหัส {u.studentCode || "-"}</span>
                          )}
                          {u.role === "ADVISOR" && (
                            <span>{u.department || "ผู้ดูแลระบบหลัก"}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              ลบ
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ADD / EDIT STUDENT MODAL                                          */}
      {/* ================================================================= */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 my-8 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingThesis
                  ? `แก้ไขข้อมูลนักศึกษา: ${editingThesis.student.name}`
                  : "เพิ่มนักศึกษาปริญญาโทเข้ากลุ่มวิจัย"}
              </h3>
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveStudentForm}
              className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ชื่อ-นามสกุล *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentForm.name}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รหัสนักศึกษา
                  </label>
                  <input
                    type="text"
                    value={studentForm.studentCode}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        studentCode: e.target.value,
                      })
                    }
                    placeholder="เช่น 67101011"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    อีเมลสำหรับเข้าสู่ระบบ *
                  </label>
                  <input
                    type="email"
                    required
                    value={studentForm.email}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, email: e.target.value })
                    }
                    placeholder="student@student.ac.th"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingThesis
                      ? "ตั้งรหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)"
                      : "รหัสผ่านเริ่มต้น *"}
                  </label>
                  <input
                    type="text"
                    required={!editingThesis}
                    value={studentForm.password}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        password: e.target.value,
                      })
                    }
                    placeholder={editingThesis ? "เว้นว่างถ้าไม่เปลี่ยน" : "password123"}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    สาขา / แขนงวิจัย *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentForm.researchArea}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        researchArea: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    อาจารย์ที่ปรึกษาร่วม (Co-Advisor)
                  </label>
                  <select
                    value={studentForm.coAdvisorId}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        coAdvisorId: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">-- ไม่ระบุ --</option>
                    {coAdvisors.map((ca) => (
                      <option key={ca.id} value={ca.id}>
                        {ca.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อหัวข้อวิทยานิพนธ์ (ภาษาไทย) *
                </label>
                <input
                  type="text"
                  required
                  value={studentForm.titleTh}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, titleTh: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อหัวข้อวิทยานิพนธ์ (ภาษาอังกฤษ)
                </label>
                <input
                  type="text"
                  value={studentForm.titleEn}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, titleEn: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สรุปไอเดียวิจัย (Idea Summary) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={studentForm.ideaSummary}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      ideaSummary: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ระเบียบวิธีวิจัย (Methodology) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={studentForm.methodology}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      methodology: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สิ่งที่ต้องเตรียมในครั้งต่อไป (Next Action)
                </label>
                <textarea
                  rows={2}
                  value={studentForm.nextAction}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      nextAction: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingStudent
                    ? "กำลังบันทึก..."
                    : editingThesis
                    ? "บันทึกการแก้ไข"
                    : "เพิ่มนักศึกษา"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
