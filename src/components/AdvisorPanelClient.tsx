"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  KeyRound,
  NotebookPen,
  Palette,
  Plus,
  Save,
  Search,
  Settings2,
  Shield,
  SlidersHorizontal,
  Star,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import type {
  AdminInsights,
  AuthUser,
  DegreeLevel,
  FacultyBrief,
  ManagedUser,
  MeetingType,
  MilestoneDefinition,
  SiteBranding,
  ThesisItem,
  UserRole,
} from "@/types/thesis";
import {
  CHAPTER_LABELS,
  calculateAverageProgress,
  extractMilestoneState,
  formatAdvisorNames,
  formatRelativeThaiTime,
  formatThaiDateTime,
  getCoAdvisors,
  getDegreeMeta,
  getLatestActivityTime,
  getMainAdvisors,
  getMilestonesForDegree,
  getProgressColor,
  getProgressTextColor,
  getStatusMeta,
  isUserOnline,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import { OverallProgressBadge } from "@/components/ProgressBars";
import DraftLinksBar from "@/components/DraftLinksBar";
import BrandingSettingsPanel from "@/components/BrandingSettingsPanel";
import MilestoneConfigModal from "@/components/MilestoneConfigModal";
import AdvisorMultiSelect from "@/components/AdvisorMultiSelect";
import AdminInsightsCards from "@/components/AdminInsightsCards";
import AdminTokenMonitorPanel from "@/components/AdminTokenMonitorPanel";

interface AdvisorPanelClientProps {
  currentUser: AuthUser;
  initialBranding: SiteBranding;
  initialTheses: ThesisItem[];
  initialUsers: ManagedUser[];
  initialAdvisors: FacultyBrief[];
  initialCoAdvisors: FacultyBrief[];
  initialSelectedThesisId?: string;
  initialTab?: string;
  adminInsights?: AdminInsights | null;
}

type TabKey = "progress" | "students" | "users" | "branding";

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(val: string): string | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export default function AdvisorPanelClient({
  currentUser,
  initialBranding,
  initialTheses,
  initialUsers,
  initialAdvisors,
  initialCoAdvisors,
  initialSelectedThesisId,
  initialTab,
  adminInsights = null,
}: AdvisorPanelClientProps) {
  const isAdmin = currentUser.role === "ADMIN";
  const isCoAdvisor = currentUser.role === "CO_ADVISOR";
  const canManageRoster =
    currentUser.role === "ADMIN" || currentUser.role === "ADVISOR";

  const computeInitialTab = (): TabKey => {
    if (isCoAdvisor) return "progress";
    if (initialTab === "branding" && isAdmin) return "branding";
    if (initialTab === "users" && isAdmin) return "users";
    if (initialTab === "students") return "students";
    if (initialTab === "progress") return "progress";
    // When empty, start Admin on users tab and Advisor on students tab
    if (initialTheses.length === 0) {
      return isAdmin ? "users" : "students";
    }
    return "progress";
  };

  const [activeTab, setActiveTab] = useState<TabKey>(computeInitialTab);
  const [theses, setTheses] = useState<ThesisItem[]>(initialTheses);
  const [users, setUsers] = useState<ManagedUser[]>(initialUsers);
  const [milestoneDefs, setMilestoneDefs] = useState<MilestoneDefinition[]>(
    initialBranding.milestoneDefinitions
  );
  const [doctoralMilestoneDefs, setDoctoralMilestoneDefs] = useState<
    MilestoneDefinition[]
  >(initialBranding.doctoralMilestoneDefinitions);
  const [milestoneModalDegree, setMilestoneModalDegree] =
    useState<DegreeLevel | null>(null);
  const [sidebarDegreeFilter, setSidebarDegreeFilter] = useState<
    "ALL" | "MASTER" | "DOCTORAL"
  >("ALL");

  const advisorsList = useMemo<FacultyBrief[]>(() => {
    if (isAdmin) {
      const faculty = users
        .filter((u) => u.role === "ADVISOR" || u.role === "CO_ADVISOR")
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          department: u.department,
          role: u.role,
        }));
      return [
        ...faculty.filter((u) => u.role === "ADVISOR"),
        ...faculty.filter((u) => u.role !== "ADVISOR"),
      ];
    }
    return initialAdvisors;
  }, [isAdmin, users, initialAdvisors]);

  const coAdvisorsList = useMemo<FacultyBrief[]>(() => {
    if (isAdmin) {
      const faculty = users
        .filter((u) => u.role === "ADVISOR" || u.role === "CO_ADVISOR")
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          department: u.department,
          role: u.role,
        }));
      return [
        ...faculty.filter((u) => u.role === "CO_ADVISOR"),
        ...faculty.filter((u) => u.role !== "CO_ADVISOR"),
      ];
    }
    return initialCoAdvisors;
  }, [isAdmin, users, initialCoAdvisors]);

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
  const [milestones, setMilestones] = useState<Record<string, boolean>>(() =>
    selectedThesis ? extractMilestoneState(selectedThesis) : {}
  );
  const [nextAction, setNextAction] = useState(selectedThesis?.nextAction ?? "");
  const [nextMeetingAt, setNextMeetingAt] = useState(
    toLocalDateTimeInput(selectedThesis?.nextMeetingAt)
  );
  const [nextMeetingType, setNextMeetingType] = useState<MeetingType | "">(
    selectedThesis?.nextMeetingType ?? ""
  );
  const [nextMeetingLocation, setNextMeetingLocation] = useState(
    selectedThesis?.nextMeetingLocation ?? ""
  );
  const [status, setStatus] = useState(selectedThesis?.status ?? "ON_TRACK");
  const [isFeatured, setIsFeatured] = useState(
    selectedThesis?.isFeatured ?? false
  );
  const [featuredNote, setFeaturedNote] = useState(
    selectedThesis?.featuredNote ?? ""
  );
  const [advisorIds, setAdvisorIds] = useState<string[]>(() =>
    selectedThesis ? getMainAdvisors(selectedThesis).map((a) => a.id) : []
  );
  const [coAdvisorIds, setCoAdvisorIds] = useState<string[]>(() =>
    selectedThesis ? getCoAdvisors(selectedThesis).map((a) => a.id) : []
  );
  const [meetingNoteSummary, setMeetingNoteSummary] = useState("");
  const [meetingNoteDate, setMeetingNoteDate] = useState("");
  const [meetingNoteType, setMeetingNoteType] =
    useState<MeetingType>("IN_CLASS");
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
    setMilestones(extractMilestoneState(t));
    setNextAction(t.nextAction);
    setNextMeetingAt(toLocalDateTimeInput(t.nextMeetingAt));
    setNextMeetingType(t.nextMeetingType ?? "");
    setNextMeetingLocation(t.nextMeetingLocation ?? "");
    setStatus(t.status);
    setIsFeatured(t.isFeatured);
    setFeaturedNote(t.featuredNote || "");
    setAdvisorIds(getMainAdvisors(t).map((a) => a.id));
    setCoAdvisorIds(getCoAdvisors(t).map((a) => a.id));
    setMeetingNoteSummary("");
    setMeetingNoteDate("");
    setMeetingNoteType("IN_CLASS");
  }

  const liveAverage = calculateAverageProgress(chapters);

  const activeMilestoneDefs = useMemo(
    () =>
      getMilestonesForDegree(
        selectedThesis?.degreeLevel,
        milestoneDefs,
        doctoralMilestoneDefs
      ),
    [selectedThesis?.degreeLevel, milestoneDefs, doctoralMilestoneDefs]
  );

  const filteredSidebarTheses = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return theses.filter((t) => {
      if (sidebarDegreeFilter !== "ALL" && t.degreeLevel !== sidebarDegreeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.student.name.toLowerCase().includes(q) ||
        (t.student.studentCode || "").toLowerCase().includes(q) ||
        t.titleTh.toLowerCase().includes(q)
      );
    });
  }, [theses, studentSearch, sidebarDegreeFilter]);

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
          milestoneState: milestones,
          nextAction,
          nextMeetingAt: fromLocalDateTimeInput(nextMeetingAt),
          nextMeetingType: nextMeetingType || null,
          nextMeetingLocation: nextMeetingLocation.trim() || null,
          isFeatured,
          featuredNote: isFeatured ? featuredNote.trim() || null : null,
          status,
          ...(canManageRoster
            ? {
                advisorIds,
                coAdvisorIds,
              }
            : {}),
          meetingNoteSummary,
          meetingNoteDate: fromLocalDateTimeInput(meetingNoteDate),
          meetingNoteType,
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
      setAdvisorIds(getMainAdvisors(data.thesis).map((a) => a.id));
      setCoAdvisorIds(getCoAdvisors(data.thesis).map((a) => a.id));
      if (isAdmin) {
        await refreshUsersList();
      }
      setMeetingNoteSummary("");
      setMeetingNoteDate("");
      setMeetingNoteType("IN_CLASS");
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
    degreeLevel: "MASTER" as DegreeLevel,
    advisorIds: [] as string[],
    coAdvisorIds: [] as string[],
    titleTh: "",
    titleEn: "",
    researchArea: "",
    ideaSummary: "",
    methodology: "",
    nextAction: "",
    manuscriptUrl: "",
    slidesUrl: "",
    repositoryUrl: "",
    shareLinksWithPeers: false,
  });
  const [savingStudent, setSavingStudent] = useState(false);

  function openAddStudentModal() {
    setEditingThesis(null);
    setStudentForm({
      name: "",
      email: "",
      password: "",
      studentCode: "",
      degreeLevel:
        sidebarDegreeFilter === "DOCTORAL" ? "DOCTORAL" : "MASTER",
      advisorIds:
        currentUser.role === "ADVISOR"
          ? [currentUser.id]
          : advisorsList[0]?.id
          ? [advisorsList[0].id]
          : [],
      coAdvisorIds: [],
      titleTh: "",
      titleEn: "",
      researchArea: "เทคโนโลยีสารสนเทศ",
      ideaSummary: "",
      methodology: "",
      nextAction: "",
      manuscriptUrl: "",
      slidesUrl: "",
      repositoryUrl: "",
      shareLinksWithPeers: false,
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
      degreeLevel: t.degreeLevel || "MASTER",
      advisorIds: getMainAdvisors(t).map((a) => a.id),
      coAdvisorIds: getCoAdvisors(t).map((a) => a.id),
      titleTh: t.titleTh,
      titleEn: t.titleEn || "",
      researchArea: t.researchArea,
      ideaSummary: t.ideaSummary,
      methodology: t.methodology,
      nextAction: t.nextAction,
      manuscriptUrl: t.manuscriptUrl || "",
      slidesUrl: t.slidesUrl || "",
      repositoryUrl: t.repositoryUrl || "",
      shareLinksWithPeers: t.shareLinksWithPeers,
    });
    setStudentModalOpen(true);
  }

  async function refreshUsersList() {
    if (!isAdmin) return;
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
            degreeLevel: studentForm.degreeLevel,
            newPassword: studentForm.password || undefined,
            advisorIds: studentForm.advisorIds,
            coAdvisorIds: studentForm.coAdvisorIds,
            titleTh: studentForm.titleTh,
            titleEn: studentForm.titleEn,
            researchArea: studentForm.researchArea,
            ideaSummary: studentForm.ideaSummary,
            methodology: studentForm.methodology,
            nextAction: studentForm.nextAction,
            manuscriptUrl: studentForm.manuscriptUrl,
            slidesUrl: studentForm.slidesUrl,
            repositoryUrl: studentForm.repositoryUrl,
            shareLinksWithPeers: studentForm.shareLinksWithPeers,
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
            advisorIds: studentForm.advisorIds,
            coAdvisorIds: studentForm.coAdvisorIds,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast("error", data.error || "ไม่สามารถเพิ่มนักศึกษาได้");
          return;
        }
        setTheses((prev) => [...prev, data.thesis]);
        if (theses.length === 0) {
          selectStudentForProgress(data.thesis);
        }
        await refreshUsersList();
        setStudentModalOpen(false);
        showToast(
          "success",
          `เพิ่มนักศึกษา ${data.thesis.student.name} เรียบร้อยแล้ว`
        );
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
  // TAB 3: User & Role Management (ADMIN ONLY)
  // =========================================================================
  const [newUserForm, setNewUserForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "ADVISOR" as UserRole,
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
        password: "",
        role: "ADVISOR",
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

  async function handleDegreeLevelChange(
    userId: string,
    newDegree: DegreeLevel
  ) {
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ degreeLevel: newDegree }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("error", data.error || "ไม่สามารถเปลี่ยนระดับการศึกษาได้");
      return;
    }
    await refreshUsersList();
    setTheses((prev) =>
      prev.map((t) =>
        t.studentId === userId ? { ...t, degreeLevel: newDegree } : t
      )
    );
    showToast(
      "success",
      `เปลี่ยนระดับของ ${data.user.name} เป็น ${getDegreeMeta(newDegree).full} เรียบร้อยแล้ว`
    );
  }

  // Inline Edit/Delete Meeting Notes in Tab 1
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteSummary, setEditNoteSummary] = useState("");
  const [editNoteNextAction, setEditNoteNextAction] = useState("");
  const [editNoteDate, setEditNoteDate] = useState("");
  const [editNoteType, setEditNoteType] = useState<MeetingType>("IN_CLASS");
  const [savingNoteEdit, setSavingNoteEdit] = useState(false);

  async function handleSaveMeetingNoteEdit(e: FormEvent, thesisId: string) {
    e.preventDefault();
    if (!editingNoteId || !editNoteSummary.trim()) return;
    setSavingNoteEdit(true);
    try {
      const res = await fetch(`/api/meeting-notes/${editingNoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: editNoteSummary.trim(),
          nextAction: editNoteNextAction.trim(),
          meetingDate: fromLocalDateTimeInput(editNoteDate),
          meetingType: editNoteType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "ไม่สามารถแก้ไขบันทึกได้");
        return;
      }
      setTheses((prev) =>
        prev.map((t) =>
          t.id === thesisId
            ? {
                ...t,
                meetingNotes: (t.meetingNotes || [])
                  .map((m) => (m.id === editingNoteId ? data.meetingNote : m))
                  .sort(
                    (a, b) =>
                      new Date(b.meetingDate).getTime() -
                      new Date(a.meetingDate).getTime()
                  ),
              }
            : t
        )
      );
      setEditingNoteId(null);
      showToast("success", "บันทึกการแก้ไขประวัติการเข้าพบแล้ว");
    } finally {
      setSavingNoteEdit(false);
    }
  }

  async function handleDeleteMeetingNote(noteId: string, thesisId: string) {
    if (!window.confirm("ยืนยันการลบบันทึกการให้คำปรึกษารายการนี้?")) return;
    const res = await fetch(`/api/meeting-notes/${noteId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      showToast("error", "ไม่สามารถลบบันทึกการให้คำปรึกษาได้");
      return;
    }
    setTheses((prev) =>
      prev.map((t) =>
        t.id === thesisId
          ? {
              ...t,
              meetingNotes: (t.meetingNotes || []).filter(
                (m) => m.id !== noteId
              ),
            }
          : t
      )
    );
    if (editingNoteId === noteId) setEditingNoteId(null);
    showToast("success", "ลบบันทึกการให้คำปรึกษาแล้ว");
  }

  async function handleResetUserPassword(u: ManagedUser) {
    const newPassword = window.prompt(
      `ตั้งรหัสผ่านใหม่สำหรับ ${u.name} (${u.email})\n(อย่างน้อย 6 ตัวอักษร):`
    );
    if (!newPassword) return;
    if (newPassword.trim().length < 6) {
      showToast("error", "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("error", data.error || "ไม่สามารถรีเซ็ตรหัสผ่านได้");
      return;
    }
    showToast("success", `เปลี่ยนรหัสผ่านให้ ${u.name} เรียบร้อยแล้ว`);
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
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isAdmin
                ? "bg-purple-50 border-purple-200 text-purple-800"
                : isCoAdvisor
                ? "bg-teal-50 border-teal-200 text-teal-800"
                : "bg-indigo-50 border-indigo-100 text-indigo-700"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            {isAdmin
              ? "System Admin Panel"
              : isCoAdvisor
              ? "Co-Advisor Progress Panel"
              : "Advisor Management Panel"}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {isAdmin
              ? "แผงควบคุมผู้ดูแลระบบ (Admin)"
              : isCoAdvisor
              ? "อัปเดตความคืบหน้านักศึกษาในความดูแล (ที่ปรึกษาร่วม)"
              : "แผงจัดการสำหรับอาจารย์ที่ปรึกษาหลัก"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? "สร้างบัญชีอาจารย์ที่ปรึกษาหลัก อาจารย์ที่ปรึกษาร่วม จัดการสิทธิ์ผู้ใช้ และดูแลข้อมูลนักศึกษาทั้งระบบ"
              : isCoAdvisor
              ? "ปรับเปอร์เซ็นต์ความคืบหน้าบทที่ 1–5 ติ๊กเกณฑ์สำเร็จการศึกษา กำหนดวันนัดหมาย และบันทึกการให้คำปรึกษาเฉพาะนักศึกษาที่คุณดูแล"
              : "ปรับเปอร์เซ็นต์ความคืบหน้าบทที่ 1–5 บันทึกการให้คำปรึกษา และจัดการข้อมูลนักศึกษาในกลุ่มวิจัย"}
          </p>
        </div>

        {/* Tab Switcher */}
        {!isCoAdvisor && (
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
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("users")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  activeTab === "users"
                    ? "bg-purple-700 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                อาจารย์ & ผู้ใช้ ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("branding")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  activeTab === "branding"
                    ? "bg-purple-700 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Palette className="h-4 w-4" />
                ตั้งค่าเว็บไซต์
              </button>
            </>
          )}
        </div>
        )}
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
                {isCoAdvisor
                  ? `นักศึกษาในความดูแล (${theses.length} คน)`
                  : `เลือกนักศึกษา (${theses.length} คน)`}
              </h2>
              {canManageRoster && (
                <button
                  type="button"
                  onClick={openAddStudentModal}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  เพิ่ม
                </button>
              )}
            </div>

            <div className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setSidebarDegreeFilter("ALL")}
                className={`flex-1 rounded-lg py-1 transition-colors ${
                  sidebarDegreeFilter === "ALL"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                ทั้งหมด ({theses.length})
              </button>
              <button
                type="button"
                onClick={() => setSidebarDegreeFilter("MASTER")}
                className={`flex-1 rounded-lg py-1 transition-colors ${
                  sidebarDegreeFilter === "MASTER"
                    ? "bg-sky-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-sky-700"
                }`}
              >
                ป.โท ({theses.filter((t) => t.degreeLevel !== "DOCTORAL").length})
              </button>
              <button
                type="button"
                onClick={() => setSidebarDegreeFilter("DOCTORAL")}
                className={`flex-1 rounded-lg py-1 transition-colors ${
                  sidebarDegreeFilter === "DOCTORAL"
                    ? "bg-fuchsia-700 text-white shadow-sm"
                    : "text-slate-500 hover:text-fuchsia-700"
                }`}
              >
                ป.เอก ({theses.filter((t) => t.degreeLevel === "DOCTORAL").length})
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
              {filteredSidebarTheses.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  ยังไม่มีรายชื่อนักศึกษา
                </p>
              ) : (
                filteredSidebarTheses.map((t) => {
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
                          <span
                            className={`shrink-0 rounded-full border px-1.5 py-0 text-[9px] font-bold ${
                              getDegreeMeta(t.degreeLevel).badgeClass
                            }`}
                          >
                            {getDegreeMeta(t.degreeLevel).short}
                          </span>
                          {t.isFeatured && (
                            <Star className="h-3.5 w-3.5 shrink-0 text-amber-500 fill-amber-500" />
                          )}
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
                })
              )}
            </div>
          </aside>

          {/* Progress Editor Main Panel */}
          <div className="lg:col-span-8 space-y-6">
            {!selectedThesis ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-700">
                  {isCoAdvisor
                    ? "ยังไม่มีนักศึกษาที่ระบุคุณเป็นอาจารย์ที่ปรึกษาร่วม"
                    : "ยังไม่มีนักศึกษาในระบบ"}
                </p>
                <p className="text-xs text-slate-500">
                  {isCoAdvisor
                    ? "กรุณาแจ้งอาจารย์ที่ปรึกษาหลักหรือผู้ดูแลระบบเพื่อระบุชื่อคุณเป็นอาจารย์ที่ปรึกษาร่วมของนักศึกษา"
                    : "กดปุ่มด้านล่างเพื่อเพิ่มนักศึกษาคนแรกเข้าสู่กลุ่มวิจัย"}
                </p>
                {canManageRoster && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={openAddStudentModal}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      <Plus className="h-4 w-4" />
                      เพิ่มนักศึกษาใหม่
                    </button>
                    <button
                      type="button"
                      onClick={() => setMilestoneModalDegree("MASTER")}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <Settings2 className="h-4 w-4" />
                      กำหนดเกณฑ์จบ ป.โท
                    </button>
                    <button
                      type="button"
                      onClick={() => setMilestoneModalDegree("DOCTORAL")}
                      className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300 bg-fuchsia-50 px-4 py-2 text-sm font-semibold text-fuchsia-800 hover:bg-fuchsia-100"
                    >
                      <Settings2 className="h-4 w-4" />
                      กำหนดเกณฑ์จบ ป.เอก
                    </button>
                  </div>
                )}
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
                      {(selectedThesis.manuscriptUrl ||
                        selectedThesis.slidesUrl ||
                        selectedThesis.repositoryUrl) && (
                        <div className="mt-2.5">
                          <DraftLinksBar
                            compact
                            manuscriptUrl={selectedThesis.manuscriptUrl}
                            slidesUrl={selectedThesis.slidesUrl}
                            repositoryUrl={selectedThesis.repositoryUrl}
                          />
                        </div>
                      )}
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

                  {/* Status + Advisor + Co-Advisor */}
                  <div className="space-y-4">
                    <div className="max-w-sm">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        สถานะความก้าวหน้า
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="ON_TRACK">ตามแผนที่กำหนด</option>
                        <option value="NEEDS_ATTENTION">ต้องติดตามใกล้ชิด</option>
                        <option value="AT_RISK">ล่าช้ากว่าแผน</option>
                        <option value="COMPLETED">พร้อมสอบ / เสร็จสมบูรณ์</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <AdvisorMultiSelect
                        label="อาจารย์ที่ปรึกษาหลัก"
                        accent="indigo"
                        options={advisorsList}
                        selectedIds={advisorIds}
                        excludedIds={coAdvisorIds}
                        excludedReason="เลือกเป็นที่ปรึกษาร่วมแล้ว"
                        disabled={!canManageRoster}
                        onChange={setAdvisorIds}
                      />

                      <AdvisorMultiSelect
                        label="อาจารย์ที่ปรึกษาร่วม"
                        accent="teal"
                        options={coAdvisorsList}
                        selectedIds={coAdvisorIds}
                        excludedIds={advisorIds}
                        excludedReason="เลือกเป็นที่ปรึกษาหลักแล้ว"
                        disabled={!canManageRoster}
                        onChange={setCoAdvisorIds}
                      />
                    </div>
                  </div>

                  {/* Graduate Milestones Checklist */}
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-950">
                        <Award className="h-4 w-4 text-emerald-600" />
                        Checklist เกณฑ์สำเร็จการศึกษา —{" "}
                        {getDegreeMeta(selectedThesis.degreeLevel).short}
                      </h3>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                          ผ่านแล้ว{" "}
                          {
                            activeMilestoneDefs.filter((m) =>
                              Boolean(milestones[m.key])
                            ).length
                          }
                          /{activeMilestoneDefs.length}
                        </span>
                        {canManageRoster && (
                          <button
                            type="button"
                            onClick={() =>
                              setMilestoneModalDegree(
                                selectedThesis.degreeLevel || "MASTER"
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 transition-colors"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                            กำหนดหัวข้อ ({getDegreeMeta(selectedThesis.degreeLevel).short})
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeMilestoneDefs.map((item) => {
                        const checked = Boolean(milestones[item.key]);
                        return (
                          <label
                            key={item.key}
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm cursor-pointer transition-colors ${
                              checked
                                ? "border-emerald-300 bg-white text-emerald-900 font-semibold shadow-sm"
                                : "border-slate-200 bg-white/70 text-slate-600 hover:border-emerald-200"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setMilestones((prev) => ({
                                  ...prev,
                                  [item.key]: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>{item.full}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Featured Role Model Toggle (Leader to follow) */}
                  <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-4 space-y-3">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isFeatured}
                        onChange={(e) => setIsFeatured(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                      />
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-950">
                          <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                          แนะนำเป็นแบบอย่าง / ผู้นำกลุ่มให้เพื่อนเข้าไปศึกษา
                        </span>
                        <p className="text-xs text-slate-600 mt-0.5">
                          นักศึกษาคนนี้จะถูกปักหมุดเด่นในแถบ &ldquo;ผู้นำความคืบหน้า &amp; แบบอย่างที่แนะนำ&rdquo; บนหน้า Dashboard (ลิงก์เอกสารแนบยังคงเคารพสิทธิ์ความเป็นส่วนตัวตามที่ตั้งไว้)
                        </p>
                      </div>
                    </label>

                    {isFeatured && (
                      <div>
                        <label className="block text-xs font-semibold text-amber-900 mb-1">
                          เหตุผล / จุดเด่นที่อยากให้เพื่อนเข้าไปศึกษา (ไม่บังคับ)
                        </label>
                        <input
                          type="text"
                          value={featuredNote}
                          onChange={(e) => setFeaturedNote(e.target.value)}
                          placeholder="เช่น ตัวอย่างการออกแบบระเบียบวิธีวิจัยบทที่ 3 ชัดเจนมาก หรือ การสรุปกรอบแนวคิดดีเยี่ยม"
                          className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>
                    )}
                  </div>

                  {/* Next Meeting Appointment (In-Class / Online) */}
                  <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-sm font-bold text-indigo-950">
                        <CalendarClock className="h-4 w-4 text-indigo-600" />
                        วันนัดหมายพบนักศึกษาครั้งถัดไป (Meeting Schedule)
                      </label>
                      {(nextMeetingAt || nextMeetingType || nextMeetingLocation) && (
                        <button
                          type="button"
                          onClick={() => {
                            setNextMeetingAt("");
                            setNextMeetingType("");
                            setNextMeetingLocation("");
                          }}
                          className="text-xs font-medium text-slate-500 hover:text-rose-600"
                        >
                          ล้างวันนัด
                        </button>
                      )}
                    </div>

                    {/* In-Class vs Online Toggle */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setNextMeetingType("IN_CLASS")}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                          nextMeetingType === "IN_CLASS"
                            ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                        }`}
                      >
                        <Building2 className="h-3.5 w-3.5" />
                        In-Class (พบในห้องเรียน / ออนไซต์)
                      </button>

                      <button
                        type="button"
                        onClick={() => setNextMeetingType("ONLINE")}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                          nextMeetingType === "ONLINE"
                            ? "border-violet-500 bg-violet-600 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
                        }`}
                      >
                        <Video className="h-3.5 w-3.5" />
                        Online (Zoom / Meet / Teams)
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          วันและเวลานัดหมาย
                        </label>
                        <input
                          type="datetime-local"
                          value={nextMeetingAt}
                          onChange={(e) => {
                            setNextMeetingAt(e.target.value);
                            if (e.target.value && !nextMeetingType) {
                              setNextMeetingType("IN_CLASS");
                            }
                          }}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {nextMeetingType === "ONLINE"
                            ? "ลิงก์ห้องประชุม Online (URL)"
                            : "ห้องเรียน / สถานที่นัดพบ (หรือลิงก์)"}
                        </label>
                        <input
                          type="text"
                          value={nextMeetingLocation}
                          onChange={(e) => setNextMeetingLocation(e.target.value)}
                          placeholder={
                            nextMeetingType === "ONLINE"
                              ? "https://meet.google.com/xxx-xxxx-xxx"
                              : "เช่น ห้อง 402 อาคารวิทยาการ หรือ ห้องพักอาจารย์"
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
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

                  {/* Meeting Notes / Consultation Attendance Log */}
                  <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                        <NotebookPen className="h-4 w-4 text-indigo-600" />
                        บันทึกการเข้าพบและให้คำปรึกษา (Meeting Log — ไม่บังคับ)
                      </label>
                      <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 tabular-nums">
                        เข้าพบสะสม {selectedThesis.meetingNotes?.length ?? 0} ครั้ง
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          วันและเวลาที่เข้าพบ (เว้นว่าง = วันนี้/เวลานี้, เลือกย้อนหลังได้)
                        </label>
                        <input
                          type="datetime-local"
                          value={meetingNoteDate}
                          onChange={(e) => setMeetingNoteDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          รูปแบบการเข้าพบ
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setMeetingNoteType("IN_CLASS")}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                              meetingNoteType === "IN_CLASS"
                                ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                                : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                            }`}
                          >
                            <Building2 className="h-3.5 w-3.5" />
                            In-Class
                          </button>
                          <button
                            type="button"
                            onClick={() => setMeetingNoteType("ONLINE")}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                              meetingNoteType === "ONLINE"
                                ? "border-violet-500 bg-violet-600 text-white shadow-sm"
                                : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
                            }`}
                          >
                            <Video className="h-3.5 w-3.5" />
                            Online
                          </button>
                        </div>
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={meetingNoteSummary}
                      onChange={(e) => setMeetingNoteSummary(e.target.value)}
                      placeholder="หากกรอกช่องนี้ ระบบจะนับเพิ่ม +1 ครั้งและบันทึกเป็นประวัติการเข้าพบพร้อมวันที่ รูปแบบ และค่าเฉลี่ย % อัตโนมัติ..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      ประวัติการเข้าพบอาจารย์ของ {selectedThesis.student.name} (
                      {selectedThesis.meetingNotes?.length ?? 0} ครั้ง)
                    </h3>
                    {(selectedThesis.meetingNotes?.length ?? 0) > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-700">
                          In-Class{" "}
                          {
                            (selectedThesis.meetingNotes || []).filter(
                              (m) => m.meetingType !== "ONLINE"
                            ).length
                          }
                        </span>
                        <span className="rounded-full bg-violet-50 border border-violet-200 px-2 py-0.5 text-violet-700">
                          Online{" "}
                          {
                            (selectedThesis.meetingNotes || []).filter(
                              (m) => m.meetingType === "ONLINE"
                            ).length
                          }
                        </span>
                      </div>
                    )}
                  </div>
                  {!selectedThesis.meetingNotes ||
                  selectedThesis.meetingNotes.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      ยังไม่มีประวัติบันทึกการเข้าพบอาจารย์
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedThesis.meetingNotes.map((mn, idx) => {
                        const isEditingNote = editingNoteId === mn.id;
                        const sessionNo =
                          (selectedThesis.meetingNotes?.length ?? 0) - idx;
                        const isOnline = mn.meetingType === "ONLINE";
                        return (
                          <div
                            key={mn.id}
                            className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                                  ครั้งที่ {sessionNo}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    isOnline
                                      ? "border-violet-200 bg-violet-50 text-violet-700"
                                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {isOnline ? "Online" : "In-Class"}
                                </span>
                                <span className="font-semibold text-indigo-700">
                                  {formatThaiDateTime(mn.meetingDate)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700 tabular-nums">
                                  เฉลี่ย {mn.snapshotAvg}%
                                </span>
                                {!isEditingNote && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNoteId(mn.id);
                                      setEditNoteSummary(mn.summary);
                                      setEditNoteNextAction(
                                        mn.nextAction || ""
                                      );
                                      setEditNoteDate(
                                        toLocalDateTimeInput(mn.meetingDate)
                                      );
                                      setEditNoteType(
                                        mn.meetingType === "ONLINE"
                                          ? "ONLINE"
                                          : "IN_CLASS"
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    แก้ไข
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteMeetingNote(
                                      mn.id,
                                      selectedThesis.id
                                    )
                                  }
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="ลบบันทึกนี้"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {isEditingNote ? (
                              <form
                                onSubmit={(e) =>
                                  handleSaveMeetingNoteEdit(
                                    e,
                                    selectedThesis.id
                                  )
                                }
                                className="space-y-2 pt-1"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    type="datetime-local"
                                    value={editNoteDate}
                                    onChange={(e) =>
                                      setEditNoteDate(e.target.value)
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                                  />
                                  <select
                                    value={editNoteType}
                                    onChange={(e) =>
                                      setEditNoteType(
                                        e.target.value as MeetingType
                                      )
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
                                  >
                                    <option value="IN_CLASS">
                                      In-Class (พบในห้องเรียน/ออนไซต์)
                                    </option>
                                    <option value="ONLINE">
                                      Online (Zoom / Meet / Teams)
                                    </option>
                                  </select>
                                </div>
                                <textarea
                                  rows={2}
                                  required
                                  value={editNoteSummary}
                                  onChange={(e) =>
                                    setEditNoteSummary(e.target.value)
                                  }
                                  className="w-full rounded-lg border border-indigo-300 bg-white p-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={editNoteNextAction}
                                  onChange={(e) =>
                                    setEditNoteNextAction(e.target.value)
                                  }
                                  placeholder="Next Action (ไม่บังคับ)"
                                  className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingNoteId(null)}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                  >
                                    ยกเลิก
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={
                                      savingNoteEdit || !editNoteSummary.trim()
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                  >
                                    <Save className="h-3 w-3" />
                                    {savingNoteEdit ? "กำลังบันทึก..." : "บันทึก"}
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <p className="text-sm text-slate-700 whitespace-pre-line">
                                  {mn.summary}
                                </p>
                                {mn.nextAction && (
                                  <p className="text-xs text-amber-800">
                                    <strong>Next Action:</strong> {mn.nextAction}
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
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
                รายชื่อนักศึกษาทั้งหมด ({theses.length} คน — ป.โท{" "}
                {theses.filter((t) => t.degreeLevel !== "DOCTORAL").length} / ป.เอก{" "}
                {theses.filter((t) => t.degreeLevel === "DOCTORAL").length})
              </h2>
              <p className="text-xs text-slate-500">
                เพิ่มนักศึกษาใหม่ แก้ไขหัวข้อวิจัย มอบหมายอาจารย์ที่ปรึกษาหลัก / ที่ปรึกษาร่วม หรือลบรายชื่อ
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

          {theses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                ยังไม่มีรายชื่อนักศึกษาในระบบ
              </p>
              <p className="text-xs text-slate-500">
                {isAdmin && advisorsList.length === 0
                  ? "แนะนำให้สร้างบัญชีอาจารย์ที่ปรึกษาหลักในแท็บ 'อาจารย์ & ผู้ใช้ระบบ' ก่อน หรือเริ่มเพิ่มนักศึกษาตอนนี้เลยก็ได้"
                  : "กดปุ่ม 'เพิ่มนักศึกษาใหม่' เพื่อเพิ่มนักศึกษาและสร้างบัญชีเข้าใช้งานให้นักศึกษา"}
              </p>
              <button
                type="button"
                onClick={openAddStudentModal}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                เพิ่มนักศึกษาคนแรก
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[880px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-4">รหัส / ชื่อนักศึกษา</th>
                      <th className="py-3.5 px-4">หัวข้อวิทยานิพนธ์ & สาขา</th>
                      <th className="py-3.5 px-4">ที่ปรึกษาหลัก / ร่วม</th>
                      <th className="py-3.5 px-3 text-center">เฉลี่ยรวม</th>
                      <th className="py-3.5 px-4 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {theses.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-slate-900">
                              {t.student.name}
                            </p>
                            <span
                              className={`rounded-full border px-2 py-0 text-[10px] font-bold ${
                                getDegreeMeta(t.degreeLevel).badgeClass
                              }`}
                            >
                              {getDegreeMeta(t.degreeLevel).short}
                            </span>
                          </div>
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
                        <td className="py-3.5 px-4 text-slate-600 space-y-0.5 max-w-xs">
                          <p>
                            <span className="text-slate-400">หลัก:</span>{" "}
                            {formatAdvisorNames(getMainAdvisors(t))}
                          </p>
                          <p>
                            <span className="text-slate-400">ร่วม:</span>{" "}
                            {formatAdvisorNames(getCoAdvisors(t))}
                          </p>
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
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: USER & ROLE MANAGEMENT (ADMIN ONLY)                        */}
      {/* ================================================================= */}
      {activeTab === "users" && isAdmin && (
        <div className="space-y-6">
          {adminInsights && (
            <AdminInsightsCards
              insights={adminInsights}
              branding={initialBranding}
              onOpenAiSettings={() => setActiveTab("branding")}
            />
          )}

          {adminInsights?.tokenMonitor && (
            <AdminTokenMonitorPanel
              monitor={adminInsights.tokenMonitor}
              branding={initialBranding}
              onOpenAiSettings={() => setActiveTab("branding")}
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Advisor / Co-Advisor / Admin Form */}
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4"
          >
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <UserPlus className="h-4 w-4 text-purple-700" />
                สร้างบัญชีอาจารย์ / ผู้ดูแลระบบ
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                สร้างบัญชีให้อาจารย์ที่ปรึกษาหลัก อาจารย์ที่ปรึกษาร่วม หรือ Admin เพิ่มเติม (สำหรับนักศึกษาให้เพิ่มในแท็บ &ldquo;นักศึกษา&rdquo; เพื่อสร้างหัวข้อวิจัยควบคู่กัน)
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อ-นามสกุล (พร้อมตำแหน่งทางวิชาการ) *
              </label>
              <input
                type="text"
                required
                value={newUserForm.name}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, name: e.target.value })
                }
                placeholder="เช่น รศ.ดร.สมชาย วิทยาการ"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                อีเมลสำหรับเข้าสู่ระบบ *
              </label>
              <input
                type="email"
                required
                value={newUserForm.email}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, email: e.target.value })
                }
                placeholder="advisor@university.ac.th"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                รหัสผ่านเริ่มต้น (อย่างน้อย 6 ตัวอักษร) *
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={newUserForm.password}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, password: e.target.value })
                }
                placeholder="กำหนดรหัสผ่านเริ่มต้น"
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
                <option value="ADVISOR">อาจารย์ที่ปรึกษาหลัก (Advisor)</option>
                <option value="CO_ADVISOR">
                  อาจารย์ที่ปรึกษาร่วม (Co-Advisor)
                </option>
                <option value="ADMIN">ผู้ดูแลระบบ (System Admin)</option>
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-purple-700 py-2.5 text-sm font-semibold text-white hover:bg-purple-800 disabled:opacity-50 transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              {creatingUser ? "กำลังสร้างบัญชี..." : "สร้างบัญชีผู้ใช้"}
            </button>
          </form>

          {/* All Users Table */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  บัญชีผู้ใช้ทั้งหมดในระบบ ({users.length} บัญชี)
                </h2>
                <p className="text-xs text-slate-500">
                  แยกสิทธิ์ชัดเจน 4 ระดับ: Admin, อาจารย์ที่ปรึกษาหลัก, อาจารย์ที่ปรึกษาร่วม, นักศึกษา
                </p>
              </div>
              <Link
                href="/account"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
              >
                <KeyRound className="h-3.5 w-3.5" />
                เปลี่ยนรหัสผ่าน Admin ของฉัน
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[660px]">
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
                    const online = isUserOnline(u.lastActiveAt);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                online ? "bg-emerald-500" : "bg-slate-300"
                              }`}
                              title={online ? "กำลังออนไลน์" : "ออฟไลน์"}
                            />
                            <span className="font-bold text-sm text-slate-900">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="rounded-full bg-purple-100 px-2 py-0 text-[10px] font-semibold text-purple-800">
                                คุณ
                              </span>
                            )}
                            {online && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0 text-[10px] font-semibold text-emerald-800">
                                ออนไลน์
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500">{u.email}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            เข้าใช้งานล่าสุด:{" "}
                            {(() => {
                              const latest = getLatestActivityTime(
                                u.lastActiveAt,
                                u.lastLoginAt
                              );
                              return latest
                                ? `${formatRelativeThaiTime(latest)} (${formatThaiDateTime(latest)})`
                                : "ยังไม่เคยเข้าสู่ระบบ";
                            })()}
                          </p>
                          <div className="mt-1">
                            {u.pdpaAcceptedAt ? (
                              <span
                                title={`ยืนยัน PDPA เมื่อ ${formatThaiDateTime(
                                  u.pdpaAcceptedAt
                                )}`}
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0 text-[10px] font-semibold text-emerald-700"
                              >
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                PDPA v{u.pdpaVersion || "1.0"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0 text-[10px] font-semibold text-amber-800">
                                ยังไม่ยืนยัน PDPA
                              </span>
                            )}
                          </div>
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
                              <option value="ADMIN">ผู้ดูแลระบบ (Admin)</option>
                              <option value="ADVISOR">
                                อาจารย์ที่ปรึกษาหลัก (Advisor)
                              </option>
                              <option value="CO_ADVISOR">
                                อาจารย์ที่ปรึกษาร่วม (Co-Advisor)
                              </option>
                              <option value="STUDENT">นักศึกษา (Student)</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {u.role === "ADVISOR" && (
                            <span>
                              ที่ปรึกษาหลัก {u._count?.advisedTheses ?? 0} คน
                            </span>
                          )}
                          {u.role === "CO_ADVISOR" && (
                            <span>
                              ที่ปรึกษาร่วม {u._count?.coAdvisedTheses ?? 0} คน ·{" "}
                              {u._count?.comments ?? 0} ข้อเสนอแนะ
                            </span>
                          )}
                          {u.role === "STUDENT" && (
                            <span className="inline-flex flex-wrap items-center gap-1.5">
                              <select
                                value={
                                  u.degreeLevel === "DOCTORAL"
                                    ? "DOCTORAL"
                                    : "MASTER"
                                }
                                onChange={(e) =>
                                  handleDegreeLevelChange(
                                    u.id,
                                    e.target.value as DegreeLevel
                                  )
                                }
                                title="เปลี่ยนระดับหลักสูตร (ป.โท / ป.เอก)"
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold cursor-pointer focus:outline-none ${
                                  getDegreeMeta(u.degreeLevel).badgeClass
                                }`}
                              >
                                <option value="MASTER">ป.โท</option>
                                <option value="DOCTORAL">ป.เอก</option>
                              </select>
                              <span>รหัส {u.studentCode || "-"}</span>
                            </span>
                          )}
                          {u.role === "ADMIN" && (
                            <span>{u.department || "ผู้ดูแลระบบกลาง"}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {!isSelf && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleResetUserPassword(u)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                title="รีเซ็ตรหัสผ่าน"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                รหัสผ่าน
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                ลบ
                              </button>
                            </div>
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
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: SITE BRANDING SETTINGS (ADMIN ONLY)                        */}
      {/* ================================================================= */}
      {activeTab === "branding" && isAdmin && (
        <BrandingSettingsPanel initialBranding={initialBranding} />
      )}

      {/* ================================================================= */}
      {/* MILESTONE CONFIG MODAL (ADVISOR & ADMIN — MASTER OR DOCTORAL)     */}
      {/* ================================================================= */}
      {milestoneModalDegree && (
        <MilestoneConfigModal
          degreeLevel={milestoneModalDegree}
          initialDefinitions={
            milestoneModalDegree === "DOCTORAL"
              ? doctoralMilestoneDefs
              : milestoneDefs
          }
          onClose={() => setMilestoneModalDegree(null)}
          onSaved={(updated, savedDegree) => {
            if (savedDegree === "DOCTORAL") {
              setDoctoralMilestoneDefs(updated);
            } else {
              setMilestoneDefs(updated);
            }
            setMilestoneModalDegree(null);
            showToast(
              "success",
              `บันทึกหัวข้อเกณฑ์สำเร็จการศึกษา ${getDegreeMeta(savedDegree).short} (${updated.length} ข้อ) เรียบร้อยแล้ว`
            );
          }}
        />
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
                  : "เพิ่มนักศึกษา (ป.โท / ป.เอก) เข้ากลุ่มวิจัย"}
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
              {/* Degree Level Selector */}
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5 space-y-2">
                <label className="block text-xs font-bold text-indigo-950">
                  ระดับหลักสูตร (นักศึกษา ป.โท และ ป.เอก จะแยกพื้นที่มองไม่เห็นข้อมูลกัน) *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setStudentForm({ ...studentForm, degreeLevel: "MASTER" })
                    }
                    className={`rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                      studentForm.degreeLevel === "MASTER"
                        ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
                    }`}
                  >
                    ปริญญาโท (ป.โท / Master&apos;s)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStudentForm({ ...studentForm, degreeLevel: "DOCTORAL" })
                    }
                    className={`rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                      studentForm.degreeLevel === "DOCTORAL"
                        ? "border-fuchsia-700 bg-fuchsia-700 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-fuchsia-300"
                    }`}
                  >
                    ปริญญาเอก (ป.เอก / Ph.D.)
                  </button>
                </div>
              </div>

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
                    placeholder="เช่น 67101001"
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
                    placeholder="student@university.ac.th"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingThesis
                      ? "ตั้งรหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)"
                      : "รหัสผ่านเริ่มต้น (อย่างน้อย 6 ตัวอักษร) *"}
                  </label>
                  <input
                    type="text"
                    required={!editingThesis}
                    minLength={editingThesis ? undefined : 6}
                    value={studentForm.password}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        password: e.target.value,
                      })
                    }
                    placeholder={
                      editingThesis ? "เว้นว่างถ้าไม่เปลี่ยน" : "กำหนดรหัสผ่านให้นักศึกษา"
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <AdvisorMultiSelect
                    label="อาจารย์ที่ปรึกษาหลัก"
                    accent="indigo"
                    options={advisorsList}
                    selectedIds={studentForm.advisorIds}
                    excludedIds={studentForm.coAdvisorIds}
                    excludedReason="เลือกเป็นที่ปรึกษาร่วมแล้ว"
                    onChange={(nextIds) =>
                      setStudentForm((prev) => ({
                        ...prev,
                        advisorIds: nextIds,
                      }))
                    }
                  />
                  <AdvisorMultiSelect
                    label="อาจารย์ที่ปรึกษาร่วม"
                    accent="teal"
                    options={coAdvisorsList}
                    selectedIds={studentForm.coAdvisorIds}
                    excludedIds={studentForm.advisorIds}
                    excludedReason="เลือกเป็นที่ปรึกษาหลักแล้ว"
                    onChange={(nextIds) =>
                      setStudentForm((prev) => ({
                        ...prev,
                        coAdvisorIds: nextIds,
                      }))
                    }
                  />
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลิงก์ร่างเล่ม (URL)
                  </label>
                  <input
                    type="text"
                    value={studentForm.manuscriptUrl}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        manuscriptUrl: e.target.value,
                      })
                    }
                    placeholder="https://docs.google.com/..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลิงก์สไลด์นำเสนอ (URL)
                  </label>
                  <input
                    type="text"
                    value={studentForm.slidesUrl}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        slidesUrl: e.target.value,
                      })
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ลิงก์โค้ด/ข้อมูล (URL)
                  </label>
                  <input
                    type="text"
                    value={studentForm.repositoryUrl}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        repositoryUrl: e.target.value,
                      })
                    }
                    placeholder="https://github.com/..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentForm.shareLinksWithPeers}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      shareLinksWithPeers: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-medium text-slate-700">
                  อนุญาตให้เพื่อนนักศึกษาเห็นลิงก์ร่างเอกสารเหล่านี้ (หากไม่เลือก จะเห็นเฉพาะเจ้าของและอาจารย์)
                </span>
              </label>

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
