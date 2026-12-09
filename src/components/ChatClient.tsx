"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  MessageCircle,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import type {
  AuthUser,
  ChatContactItem,
  ChatMessageItem,
} from "@/types/thesis";
import {
  formatRelativeThaiTime,
  formatThaiDate,
  formatThaiDateTime,
  getDegreeMeta,
  getLatestActivityTime,
} from "@/lib/thesis-utils";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import {
  CHAT_RETENTION_OPTIONS,
  getChatRetentionLabel,
} from "@/lib/chat-utils";
import { isUserIdle, subscribeUserResume } from "@/lib/client-activity";
import UserAvatar from "@/components/UserAvatar";

const CHAT_MSG_POLL_MS = 8_000; // 8s active chat poll (reduced from 4.5s to save Vercel/Neon quota)
const CHAT_CONTACT_POLL_MS = 45_000; // 45s contact list poll (reduced from 15s)
const CHAT_IDLE_PAUSE_MS = 4 * 60 * 1000; // Pause chat polling after 4 min idle so Neon can auto-suspend

interface ChatClientProps {
  user: AuthUser;
  initialPeerId?: string | null;
  initialRetentionDays: number;
}

function formatThaiTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return (
    new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date) + " น."
  );
}

function getHostnameLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "ลิงก์เอกสารแนบ";
  }
}

export default function ChatClient({
  user,
  initialPeerId,
  initialRetentionDays,
}: ChatClientProps) {
  const isStudent = user.role === "STUDENT";
  const canConfigureRetention =
    user.role === "ADMIN" || user.role === "ADVISOR";

  const [contacts, setContacts] = useState<ChatContactItem[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(
    initialPeerId || null
  );
  const [search, setSearch] = useState("");
  const [contactFilter, setContactFilter] = useState<
    "ALL" | "ONLINE" | "MASTER" | "DOCTORAL"
  >("ALL");

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [retentionDays, setRetentionDays] =
    useState<number>(initialRetentionDays);

  // Composer state
  const [text, setText] = useState("");
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentLabel, setAttachmentLabel] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // Retention modal state (Admin & Advisor)
  const [retentionModalOpen, setRetentionModalOpen] = useState(false);
  const [retentionInput, setRetentionInput] = useState<number>(
    initialRetentionDays
  );
  const [totalStoredMessages, setTotalStoredMessages] = useState<number>(0);
  const [oldestMessageAt, setOldestMessageAt] = useState<string | null>(null);
  const [savingRetention, setSavingRetention] = useState(false);
  const [retentionFeedback, setRetentionFeedback] = useState("");
  const [retentionError, setRetentionError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevMsgCountRef = useRef<number>(0);

  const selectedPeer = useMemo(
    () => contacts.find((c) => c.id === selectedPeerId) || null,
    [contacts, selectedPeerId]
  );

  const fetchContacts = useCallback(async (silent = false) => {
    if (!silent) setLoadingContacts(true);
    try {
      const res = await fetch("/api/chat/contacts");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.contacts)) {
          setContacts(data.contacts);
        }
        if (typeof data.retentionDays === "number") {
          setRetentionDays(data.retentionDays);
        }
      }
    } catch {
      // silent fail
    } finally {
      if (!silent) setLoadingContacts(false);
    }
  }, []);

  const fetchMessages = useCallback(
    async (peerId: string, silent = false) => {
      if (!silent) setLoadingMessages(true);
      try {
        const res = await fetch(
          `/api/chat/messages?peerId=${encodeURIComponent(peerId)}${
            silent ? "&poll=1" : ""
          }`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            setMessages(data.messages);
          }
          if (typeof data.retentionDays === "number") {
            setRetentionDays(data.retentionDays);
          }
          if (data.peer) {
            setContacts((prev) =>
              prev.map((c) =>
                c.id === peerId
                  ? {
                      ...c,
                      isOnline: data.peer.isOnline,
                      lastActiveAt: data.peer.lastActiveAt,
                      lastLoginAt: data.peer.lastLoginAt,
                      avatarUrl:
                        data.peer.avatarUrl !== undefined
                          ? data.peer.avatarUrl
                          : c.avatarUrl,
                      unreadCount: 0,
                    }
                  : c
              )
            );
          }
        }
      } catch {
        // silent fail
      } finally {
        if (!silent) setLoadingMessages(false);
      }
    },
    []
  );

  // Initial load of contacts
  useEffect(() => {
    fetchContacts(false);
  }, [fetchContacts]);

  // Auto-select initialPeerId or first contact on desktop
  useEffect(() => {
    if (contacts.length === 0) return;
    if (selectedPeerId && contacts.some((c) => c.id === selectedPeerId)) return;
    if (initialPeerId && contacts.some((c) => c.id === initialPeerId)) {
      setSelectedPeerId(initialPeerId);
    }
  }, [contacts, initialPeerId, selectedPeerId]);

  // Fetch messages when peer changes
  useEffect(() => {
    if (!selectedPeerId) {
      setMessages([]);
      prevMsgCountRef.current = 0;
      return;
    }
    setSendError("");
    fetchMessages(selectedPeerId, false);
  }, [selectedPeerId, fetchMessages]);

  // Smart polling for near real-time chat when tab is visible and user is active (pauses when idle)
  useEffect(() => {
    const msgTimer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        selectedPeerId &&
        !isUserIdle(CHAT_IDLE_PAUSE_MS)
      ) {
        fetchMessages(selectedPeerId, true);
      }
    }, CHAT_MSG_POLL_MS);

    const contactTimer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !isUserIdle(CHAT_IDLE_PAUSE_MS)
      ) {
        fetchContacts(true);
      }
    }, CHAT_CONTACT_POLL_MS);

    const unsubscribeResume = subscribeUserResume({
      idleThresholdMs: CHAT_IDLE_PAUSE_MS,
      minCooldownMs: 10_000,
      onResume: () => {
        if (selectedPeerId) {
          fetchMessages(selectedPeerId, true);
        }
        fetchContacts(true);
      },
    });

    return () => {
      clearInterval(msgTimer);
      clearInterval(contactTimer);
      unsubscribeResume();
    };
  }, [selectedPeerId, fetchMessages, fetchContacts]);

  // Scroll to bottom when new messages arrive or peer changes
  useEffect(() => {
    if (messages.length !== prevMsgCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      prevMsgCountRef.current = messages.length;
    }
  }, [messages]);

  async function handleSend(e?: FormEvent) {
    if (e) e.preventDefault();
    if (!selectedPeerId || sending) return;
    if (!text.trim() && !attachmentUrl.trim()) return;

    setSending(true);
    setSendError("");
    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: selectedPeerId,
          content: text.trim(),
          attachmentUrl: attachmentUrl.trim(),
          attachmentLabel: attachmentLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSendError(data.error || "ไม่สามารถส่งข้อความได้");
        return;
      }

      const created = data.message as ChatMessageItem;
      setMessages((prev) => [...prev, created]);
      setText("");
      setAttachmentUrl("");
      setAttachmentLabel("");
      setShowLinkBox(false);
      fetchContacts(true);
    } catch {
      setSendError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSending(false);
    }
  }

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  async function handleDeleteMessage(messageId: string) {
    const res = await fetch(`/api/chat/messages/${messageId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      fetchContacts(true);
    }
  }

  async function openRetentionModal() {
    setRetentionModalOpen(true);
    setRetentionFeedback("");
    setRetentionError("");
    setRetentionInput(retentionDays);
    try {
      const res = await fetch("/api/chat/retention");
      if (res.ok) {
        const data = await res.json();
        setRetentionInput(data.retentionDays ?? retentionDays);
        setTotalStoredMessages(data.totalMessages ?? 0);
        setOldestMessageAt(data.oldestMessageAt || null);
      }
    } catch {
      // ignore
    }
  }

  async function handleSaveRetention(e: FormEvent) {
    e.preventDefault();
    setSavingRetention(true);
    setRetentionFeedback("");
    setRetentionError("");
    try {
      const res = await fetch("/api/chat/retention", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retentionDays: retentionInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRetentionError(data.error || "ไม่สามารถบันทึกการตั้งค่าได้");
        return;
      }
      setRetentionDays(data.retentionDays);
      setTotalStoredMessages(data.remainingMessages ?? 0);
      setRetentionFeedback(
        data.deletedCount > 0
          ? `บันทึกเรียบร้อยแล้ว (ลบข้อความที่เก่ากว่ากำหนดอัตโนมัติ ${data.deletedCount} ข้อความ)`
          : "บันทึกการตั้งค่าการเก็บประวัติแชตเรียบร้อยแล้ว"
      );
      if (selectedPeerId) fetchMessages(selectedPeerId, true);
      fetchContacts(true);
    } catch {
      setRetentionError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSavingRetention(false);
    }
  }

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (contactFilter === "ONLINE" && !c.isOnline) return false;
      if (
        contactFilter === "MASTER" &&
        !(c.role === "STUDENT" && c.degreeLevel !== "DOCTORAL")
      ) {
        return false;
      }
      if (
        contactFilter === "DOCTORAL" &&
        !(c.role === "STUDENT" && c.degreeLevel === "DOCTORAL")
      ) {
        return false;
      }
      if (q) {
        const hay = [
          c.name,
          c.studentCode || "",
          c.email,
          c.relationLabel || "",
          c.thesisTitle || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contacts, search, contactFilter]);

  const onlineContactsCount = useMemo(
    () => contacts.filter((c) => c.isOnline).length,
    [contacts]
  );

  // Group messages by Thai calendar date for clean day dividers
  const groupedMessages = useMemo(() => {
    const groups: { dateLabel: string; items: ChatMessageItem[] }[] = [];
    for (const m of messages) {
      const dateLabel = formatThaiDate(m.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.dateLabel !== dateLabel) {
        groups.push({ dateLabel, items: [m] });
      } else {
        last.items.push(m);
      }
    }
    return groups;
  }, [messages]);

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-0.5 text-xs font-semibold text-indigo-700">
              <MessageCircle className="h-3.5 w-3.5" />
              Chat Online / Offline
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Clock className="h-3 w-3 text-slate-500" />
              {getChatRetentionLabel(retentionDays)}
            </span>
          </div>
          <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
            ห้องสนทนากับ{isStudent ? "อาจารย์" : "นักศึกษาและคณาจารย์"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {isStudent
              ? "เลือกอาจารย์ที่ต้องการปรึกษา สนทนาสดได้ทันทีตอนออนไลน์หรือฝากข้อความไว้ตอนออฟไลน์ (แนบเอกสารเป็นลิงก์เท่านั้น)"
              : "สนทนากับนักศึกษา ป.โท / ป.เอก และอาจารย์ร่วมวิจัย รองรับการส่งลิงก์เอกสารและตั้งค่าลบ Log อัตโนมัติ"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canConfigureRetention && (
            <button
              type="button"
              onClick={openRetentionModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors shadow-sm"
            >
              <Settings2 className="h-4 w-4" />
              ตั้งค่าลบ Log อัตโนมัติ
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              fetchContacts(false);
              if (selectedPeerId) fetchMessages(selectedPeerId, false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            title="รีเฟรชรายการแชต"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            รีเฟรช
          </button>
        </div>
      </div>

      {/* Main Two-Pane Chat Container */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden flex h-[calc(100vh-14.5rem)] min-h-[520px] max-h-[760px]">
        {/* Left Pane: Contacts List */}
        <aside
          className={`w-full md:w-80 lg:w-96 border-r border-slate-200 flex-col bg-slate-50/40 shrink-0 ${
            selectedPeerId ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="p-3.5 border-b border-slate-200 bg-white space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {isStudent ? "เลือกอาจารย์ที่ต้องการสนทนา" : "รายชื่อผู้สนทนา"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ออนไลน์ {onlineContactsCount}
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isStudent
                    ? "ค้นหาชื่ออาจารย์..."
                    : "ค้นหาชื่อนักศึกษา รหัส หรืออาจารย์..."
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setContactFilter("ALL")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  contactFilter === "ALL"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                ทั้งหมด ({contacts.length})
              </button>
              <button
                type="button"
                onClick={() => setContactFilter("ONLINE")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  contactFilter === "ONLINE"
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                ออนไลน์ ({onlineContactsCount})
              </button>
              {!isStudent && (
                <>
                  <button
                    type="button"
                    onClick={() => setContactFilter("MASTER")}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      contactFilter === "MASTER"
                        ? "bg-sky-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    ป.โท
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactFilter("DOCTORAL")}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      contactFilter === "DOCTORAL"
                        ? "bg-fuchsia-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    ป.เอก
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingContacts ? (
              <div className="p-6 text-center text-xs text-slate-400">
                กำลังโหลดรายชื่อ...
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ไม่พบรายชื่อผู้สนทนาตามเงื่อนไขที่เลือก
              </div>
            ) : (
              filteredContacts.map((c) => {
                const active = selectedPeerId === c.id;
                const degMeta =
                  c.role === "STUDENT" ? getDegreeMeta(c.degreeLevel) : null;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedPeerId(c.id)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                      active
                        ? "bg-indigo-50/90 border-l-4 border-l-indigo-600"
                        : "hover:bg-white"
                    }`}
                  >
                    {/* Avatar + Online Dot */}
                    <div className="relative shrink-0 mt-0.5">
                      <UserAvatar
                        name={c.name}
                        avatarUrl={c.avatarUrl}
                        role={c.role}
                        degreeLevel={c.degreeLevel}
                        size="md"
                      />
                      <span
                        title={c.isOnline ? "กำลังออนไลน์" : "ออฟไลน์"}
                        className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                          c.isOnline ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {c.name}
                        </span>
                        {c.lastMessage && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatRelativeThaiTime(c.lastMessage.createdAt)}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        {degMeta ? (
                          <span
                            className={`rounded-full border px-1.5 py-0 text-[9px] font-semibold ${degMeta.badgeClass}`}
                          >
                            {degMeta.short}
                          </span>
                        ) : (
                          <span
                            className={`rounded-full border px-1.5 py-0 text-[9px] font-medium ${getRoleBadgeColor(
                              c.role
                            )}`}
                          >
                            {getRoleLabel(c.role)}
                          </span>
                        )}
                        {c.relationLabel && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0 text-[9px] font-semibold text-amber-800 truncate max-w-[140px]">
                            {c.relationLabel}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-500 truncate">
                          {c.lastMessage ? (
                            <>
                              {c.lastMessage.isMine ? "คุณ: " : ""}
                              {c.lastMessage.content ||
                                (c.lastMessage.hasAttachment
                                  ? "📎 แนบลิงก์เอกสาร"
                                  : "")}
                            </>
                          ) : (
                            <span className="text-slate-400">
                              {c.isOnline
                                ? "ออนไลน์อยู่ — คลิกเพื่อเริ่มสนทนา"
                                : getLatestActivityTime(
                                    c.lastActiveAt,
                                    c.lastLoginAt
                                  )
                                ? `ออฟไลน์ · ล่าสุด ${formatRelativeThaiTime(
                                    getLatestActivityTime(
                                      c.lastActiveAt,
                                      c.lastLoginAt
                                    )
                                  )}`
                                : "คลิกเพื่อส่งข้อความ"}
                            </span>
                          )}
                        </p>

                        {c.unreadCount > 0 && (
                          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white shrink-0">
                            {c.unreadCount > 99 ? "99+" : c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Active Conversation */}
        <section
          className={`flex-1 flex-col min-w-0 bg-slate-50/50 ${
            selectedPeerId ? "flex" : "hidden md:flex"
          }`}
        >
          {!selectedPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-3">
                <MessageCircle className="h-8 w-8" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                เลือกผู้สนทนาจากรายชื่อด้านซ้าย
              </h3>
              <p className="mt-1 max-w-md text-xs sm:text-sm text-slate-500">
                {isStudent
                  ? "คุณสามารถเลือกสนทนากับอาจารย์ที่ปรึกษาหลัก อาจารย์ที่ปรึกษาร่วม หรืออาจารย์ท่านอื่นในกลุ่มวิจัยได้ทั้งตอนออนไลน์และฝากข้อความออฟไลน์"
                  : "เลือกนักศึกษา ป.โท / ป.เอก หรืออาจารย์ร่วมวิจัยเพื่อสนทนาและส่งลิงก์เอกสาร"}
              </p>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="border-b border-slate-200 bg-white px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPeerId(null)}
                    className="md:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    aria-label="กลับไปรายชื่อ"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>

                  <div className="relative shrink-0">
                    <UserAvatar
                      name={selectedPeer.name}
                      avatarUrl={selectedPeer.avatarUrl}
                      role={selectedPeer.role}
                      degreeLevel={selectedPeer.degreeLevel}
                      size="md"
                    />
                    <span
                      className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                        selectedPeer.isOnline
                          ? "bg-emerald-500"
                          : "bg-slate-300"
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {selectedPeer.name}
                      </h3>
                      <span
                        className={`rounded-full border px-2 py-0 text-[10px] font-medium ${getRoleBadgeColor(
                          selectedPeer.role
                        )}`}
                      >
                        {getRoleLabel(
                          selectedPeer.role,
                          selectedPeer.degreeLevel
                        )}
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                      {selectedPeer.isOnline ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <Radio className="h-3 w-3" />
                          กำลังออนไลน์ — สนทนาสดได้ทันที
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          ออฟไลน์
                          {getLatestActivityTime(
                            selectedPeer.lastActiveAt,
                            selectedPeer.lastLoginAt
                          )
                            ? ` · ใช้งานล่าสุด ${formatRelativeThaiTime(
                                getLatestActivityTime(
                                  selectedPeer.lastActiveAt,
                                  selectedPeer.lastLoginAt
                                )
                              )}`
                            : ""}{" "}
                          <span className="text-indigo-600 font-medium">
                            (ฝากข้อความไว้ได้)
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {selectedPeer.thesisId && (
                  <Link
                    href={`/students/${selectedPeer.thesisId}`}
                    className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 shrink-0"
                  >
                    ดูวิทยานิพนธ์
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                {/* Retention Notice */}
                <div className="mx-auto max-w-lg rounded-xl border border-slate-200/80 bg-white/90 px-3.5 py-2 text-center text-[11px] text-slate-500">
                  การสนทนาส่วนตัวระหว่างคุณกับ{" "}
                  <strong className="text-slate-700">
                    {selectedPeer.name}
                  </strong>{" "}
                  · {getChatRetentionLabel(retentionDays)}
                </div>

                {loadingMessages ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    กำลังโหลดประวัติการสนทนา...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-slate-700">
                      ยังไม่มีข้อความในห้องสนทนานี้
                    </p>
                    <p className="text-xs text-slate-500">
                      เริ่มต้นส่งข้อความหรือแนบลิงก์เอกสาร (Google Docs / Drive / Overleaf) ด้านล่างได้เลย
                    </p>
                  </div>
                ) : (
                  groupedMessages.map((group) => (
                    <div key={group.dateLabel} className="space-y-3">
                      <div className="flex justify-center">
                        <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[10px] font-semibold text-slate-600">
                          {group.dateLabel}
                        </span>
                      </div>

                      {group.items.map((m) => {
                        const isMine = m.senderId === user.id;
                        return (
                          <div
                            key={m.id}
                            className={`flex items-end gap-2 ${
                              isMine ? "justify-end" : "justify-start"
                            }`}
                          >
                            {!isMine && (
                              <UserAvatar
                                name={selectedPeer.name}
                                avatarUrl={selectedPeer.avatarUrl}
                                role={selectedPeer.role}
                                degreeLevel={selectedPeer.degreeLevel}
                                size="sm"
                                className="mb-5 shadow-sm"
                              />
                            )}

                            <div
                              className={`flex flex-col max-w-[82%] sm:max-w-[70%] ${
                                isMine ? "items-end" : "items-start"
                              }`}
                            >
                              <div
                                className={`group flex items-end gap-1.5 ${
                                  isMine ? "flex-row" : "flex-row-reverse"
                                }`}
                              >
                                {(isMine || user.role === "ADMIN") && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMessage(m.id)}
                                    title="ลบข้อความนี้"
                                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-opacity shrink-0"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}

                                <div
                                  className={`rounded-2xl px-3.5 py-2.5 shadow-sm space-y-2 ${
                                    isMine
                                      ? "bg-indigo-600 text-white rounded-br-md"
                                      : "bg-white border border-slate-200/90 text-slate-800 rounded-bl-md"
                                  }`}
                                >
                                  {m.content && (
                                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                                      {m.content}
                                    </p>
                                  )}

                                  {m.attachmentUrl && (
                                    <a
                                      href={m.attachmentUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                        isMine
                                          ? "border-indigo-400/70 bg-indigo-700/70 text-white hover:bg-indigo-700"
                                          : "border-indigo-200 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100/70"
                                      }`}
                                    >
                                      <div
                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                          isMine
                                            ? "bg-white/15 text-white"
                                            : "bg-indigo-600 text-white"
                                        }`}
                                      >
                                        <Link2 className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="font-bold truncate">
                                          {m.attachmentLabel ||
                                            getHostnameLabel(m.attachmentUrl)}
                                        </p>
                                        <p
                                          className={`text-[10px] truncate ${
                                            isMine
                                              ? "text-indigo-200"
                                              : "text-indigo-700/80"
                                          }`}
                                        >
                                          {m.attachmentUrl}
                                        </p>
                                      </div>
                                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
                                    </a>
                                  )}
                                </div>
                              </div>

                              <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">
                                <span title={formatThaiDateTime(m.createdAt)}>
                                  {formatThaiTimeOnly(m.createdAt)}
                                </span>
                                {isMine && (
                                  <span className="inline-flex items-center gap-0.5">
                                    {m.readAt ? (
                                      <>
                                        <CheckCheck className="h-3 w-3 text-indigo-500" />
                                        <span className="text-indigo-600 font-medium">
                                          อ่านแล้ว
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Check className="h-3 w-3 text-slate-400" />
                                        <span>ส่งแล้ว</span>
                                      </>
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>

                            {isMine && (
                              <UserAvatar
                                name={user.name}
                                avatarUrl={user.avatarUrl}
                                role={user.role}
                                degreeLevel={user.degreeLevel}
                                size="sm"
                                className="mb-5 shadow-sm"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="border-t border-slate-200 bg-white p-3 sm:p-3.5 space-y-2.5"
              >
                {sendError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                    {sendError}
                  </p>
                )}

                {showLinkBox && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                        <Link2 className="h-3.5 w-3.5" />
                        แนบลิงก์เอกสาร (URL เท่านั้น — ประหยัดพื้นที่ระบบ)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLinkBox(false);
                          setAttachmentUrl("");
                          setAttachmentLabel("");
                        }}
                        className="rounded p-0.5 text-slate-400 hover:bg-white hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="url"
                        value={attachmentUrl}
                        onChange={(e) => setAttachmentUrl(e.target.value)}
                        placeholder="https://docs.google.com/... หรือ Drive / Overleaf / GitHub"
                        className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <input
                        type="text"
                        value={attachmentLabel}
                        onChange={(e) => setAttachmentLabel(e.target.value)}
                        placeholder="ชื่อเอกสาร (ไม่บังคับ เช่น ร่างบทที่ 3 ล่าสุด)"
                        className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLinkBox((prev) => !prev)}
                    title="แนบลิงก์เอกสาร (URL เท่านั้น)"
                    className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors shrink-0 ${
                      showLinkBox || attachmentUrl.trim()
                        ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                    }`}
                  >
                    <Link2 className="h-4 w-4" />
                    <span className="hidden sm:inline">แนบลิงก์เอกสาร</span>
                  </button>

                  <textarea
                    rows={1}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      selectedPeer.isOnline
                        ? `พิมพ์ข้อความถึง ${selectedPeer.name}... (กด Enter เพื่อส่ง)`
                        : `ฝากข้อความออฟไลน์ถึง ${selectedPeer.name}... (กด Enter เพื่อส่ง)`
                    }
                    className="flex-1 max-h-28 resize-none rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />

                  <button
                    type="submit"
                    disabled={
                      sending || (!text.trim() && !attachmentUrl.trim())
                    }
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shrink-0"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">ส่ง</span>
                  </button>
                </div>

                <p className="text-[10px] text-slate-400">
                  เพื่อประหยัดพื้นที่ระบบ รองรับการส่งข้อความและแนบเอกสารเป็น <strong>ลิงก์ URL เท่านั้น</strong> (เช่น Google Drive, Google Docs, OneDrive, Overleaf, GitHub)
                </p>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Retention Settings Modal (Admin / Advisor only) */}
      {retentionModalOpen && canConfigureRetention && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Settings2 className="h-4 w-4 text-indigo-600" />
                  ตั้งค่าการเก็บและลบประวัติแชตอัตโนมัติ (Chat Log Retention)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  ข้อความที่เก่ากว่าจำนวนวันที่กำหนดจะถูกลบออกจากฐานข้อมูลอัตโนมัติเพื่อประหยัดพื้นที่ระบบหลังบ้าน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRetentionModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                ข้อความแชตในฐานข้อมูลปัจจุบัน:{" "}
                <strong className="text-slate-900 tabular-nums">
                  {totalStoredMessages.toLocaleString("th-TH")} ข้อความ
                </strong>
              </span>
              {oldestMessageAt && (
                <span className="text-slate-500">
                  เก่าสุด: {formatThaiDate(oldestMessageAt)}
                </span>
              )}
            </div>

            <form onSubmit={handleSaveRetention} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  เลือกระยะเวลาเก็บประวัติแชตย้อนหลัง
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CHAT_RETENTION_OPTIONS.map((opt) => (
                    <button
                      key={opt.days}
                      type="button"
                      onClick={() => setRetentionInput(opt.days)}
                      title={opt.hint}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        retentionInput === opt.days
                          ? "border-indigo-500 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-200"
                          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-xs font-medium text-slate-600 shrink-0">
                  หรือกำหนดเอง (วัน):
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={retentionInput}
                  onChange={(e) =>
                    setRetentionInput(
                      Math.max(0, Math.min(365, Number(e.target.value) || 0))
                    )
                  }
                  className="w-24 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <span className="text-[11px] text-slate-500">
                  (ใส่ 0 = ไม่ลบอัตโนมัติ, สูงสุด 365 วัน)
                </span>
              </div>

              {retentionInput > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-900">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    เมื่อกดบันทึก ระบบจะลบข้อความที่เก่ากว่า{" "}
                    <strong>{retentionInput} วัน</strong> ทันที และจะคอยลบอัตโนมัติเป็นระยะเมื่อมีการใช้งานห้องแชต
                  </span>
                </div>
              )}

              {retentionError && (
                <p className="text-xs font-medium text-rose-600">
                  {retentionError}
                </p>
              )}
              {retentionFeedback && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {retentionFeedback}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRetentionModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ปิด
                </button>
                <button
                  type="submit"
                  disabled={savingRetention}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingRetention
                    ? "กำลังบันทึกและล้าง Log..."
                    : "บันทึกการตั้งค่า"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
