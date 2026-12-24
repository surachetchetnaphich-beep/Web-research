"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bot,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  MessageCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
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
import {
  AI_CONTACT_ID,
  AI_CONTACT_META,
  getAiQuickPrompts,
} from "@/lib/ai-agent-shared";
import UserAvatar from "@/components/UserAvatar";
import AiMessageContent from "@/components/AiMessageContent";

const CHAT_MSG_POLL_MS = 8_000; // 8s active chat poll (reduced from 4.5s to save Vercel/Neon quota)
const CHAT_CONTACT_POLL_MS = 45_000; // 45s contact list poll (reduced from 15s)
const CHAT_IDLE_PAUSE_MS = 4 * 60 * 1000; // Pause chat polling after 4 min idle so Neon can auto-suspend

interface ChatClientProps {
  user: AuthUser;
  initialPeerId?: string | null;
  initialAiPrompt?: string | null;
  initialRetentionDays: number;
  initialAiEnabled?: boolean;
  initialAiDailyLimit?: number;
  initialAiConfigured?: boolean;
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
  initialAiPrompt,
  initialRetentionDays,
  initialAiEnabled = true,
  initialAiDailyLimit = 30,
  initialAiConfigured = false,
}: ChatClientProps) {
  const isStudent = user.role === "STUDENT";
  const canConfigureRetention =
    user.role === "ADMIN" || user.role === "ADVISOR";
  const showAiContact = initialAiEnabled || user.role === "ADMIN";
  const aiQuickPrompts = useMemo(
    () => getAiQuickPrompts(user.role),
    [user.role]
  );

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

  // AI Contact state
  const [aiEnabled, setAiEnabled] = useState<boolean>(initialAiEnabled);
  const [aiConfigured, setAiConfigured] = useState<boolean>(initialAiConfigured);
  const [aiDailyLimit, setAiDailyLimit] = useState<number>(initialAiDailyLimit);
  const [aiUsedToday, setAiUsedToday] = useState<number>(0);
  const [aiRemainingToday, setAiRemainingToday] = useState<number | null>(
    initialAiDailyLimit > 0 ? initialAiDailyLimit : null
  );
  const [aiMessages, setAiMessages] = useState<ChatMessageItem[]>([]);
  const [loadingAiMessages, setLoadingAiMessages] = useState(false);
  const [aiLoadedOnce, setAiLoadedOnce] = useState(false);
  const [aiStreamingText, setAiStreamingText] = useState("");
  const [aiToolStatus, setAiToolStatus] = useState("");
  const [clearingAi, setClearingAi] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const autoPromptSentRef = useRef<boolean>(false);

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

  const isAiSelected = selectedPeerId === AI_CONTACT_ID;

  const selectedPeer = useMemo(
    () =>
      isAiSelected
        ? null
        : contacts.find((c) => c.id === selectedPeerId) || null,
    [contacts, selectedPeerId, isAiSelected]
  );

  const activeMessages = isAiSelected ? aiMessages : messages;
  const activeLoadingMessages = isAiSelected
    ? loadingAiMessages
    : loadingMessages;

  const fetchAiHistory = useCallback(async (silent = false) => {
    if (!silent) setLoadingAiMessages(true);
    try {
      const res = await fetch("/api/chat/ai", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.enabled === "boolean") setAiEnabled(data.enabled);
        if (typeof data.configured === "boolean")
          setAiConfigured(data.configured);
        if (typeof data.dailyLimit === "number")
          setAiDailyLimit(data.dailyLimit);
        if (typeof data.usedToday === "number") setAiUsedToday(data.usedToday);
        if (
          typeof data.remainingToday === "number" ||
          data.remainingToday === null
        ) {
          setAiRemainingToday(data.remainingToday);
        }
        if (typeof data.retentionDays === "number") {
          setRetentionDays(data.retentionDays);
        }
        if (Array.isArray(data.messages)) {
          setAiMessages(data.messages);
        }
        setAiLoadedOnce(true);
      }
    } catch {
      // silent fail
    } finally {
      if (!silent) setLoadingAiMessages(false);
    }
  }, []);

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
    if (initialPeerId === AI_CONTACT_ID && showAiContact) {
      setSelectedPeerId(AI_CONTACT_ID);
      return;
    }
    if (contacts.length === 0) return;
    if (selectedPeerId === AI_CONTACT_ID) return;
    if (selectedPeerId && contacts.some((c) => c.id === selectedPeerId)) return;
    if (initialPeerId && contacts.some((c) => c.id === initialPeerId)) {
      setSelectedPeerId(initialPeerId);
    }
  }, [contacts, initialPeerId, selectedPeerId, showAiContact]);

  // Fetch messages when peer changes
  useEffect(() => {
    if (!selectedPeerId) {
      setMessages([]);
      prevMsgCountRef.current = 0;
      return;
    }
    setSendError("");
    if (selectedPeerId === AI_CONTACT_ID) {
      setShowLinkBox(false);
      fetchAiHistory(aiLoadedOnce);
      return;
    }
    fetchMessages(selectedPeerId, false);
  }, [selectedPeerId, fetchMessages, fetchAiHistory, aiLoadedOnce]);

  // Smart polling for near real-time chat when tab is visible and user is active (pauses when idle or inside AI thread)
  useEffect(() => {
    const msgTimer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        selectedPeerId &&
        selectedPeerId !== AI_CONTACT_ID &&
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
        if (selectedPeerId && selectedPeerId !== AI_CONTACT_ID) {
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

  // Scroll to bottom when new messages arrive, AI streams, or peer changes
  useEffect(() => {
    if (
      activeMessages.length !== prevMsgCountRef.current ||
      aiStreamingText ||
      aiToolStatus
    ) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      prevMsgCountRef.current = activeMessages.length;
    }
  }, [activeMessages, aiStreamingText, aiToolStatus]);

  // Abort ongoing AI stream on unmount
  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  // Auto-send contextual prompt when navigated via /chat?peer=ai-thesis-agent&prompt=...
  useEffect(() => {
    const trimmedPrompt = (initialAiPrompt || "").trim();
    if (
      !trimmedPrompt ||
      autoPromptSentRef.current ||
      selectedPeerId !== AI_CONTACT_ID ||
      !aiLoadedOnce ||
      !aiEnabled ||
      !aiConfigured ||
      sending
    ) {
      return;
    }
    autoPromptSentRef.current = true;
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete("prompt");
      window.history.replaceState({}, "", nextUrl.toString());
    } catch {
      // ignore URL cleanup error
    }
    handleSendAi(trimmedPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAiPrompt, selectedPeerId, aiLoadedOnce, aiEnabled, aiConfigured, sending]);

  async function handleSendAi(promptOverride?: string) {
    const prompt = (promptOverride ?? text).trim();
    if (!prompt || sending) return;

    setSending(true);
    setSendError("");
    setAiStreamingText("");
    setAiToolStatus("กำลังส่งคำถามไปยังผู้ช่วยวิจัย AI...");
    if (!promptOverride) setText("");

    const controller = new AbortController();
    aiAbortRef.current = controller;

    let confirmedUserMsgId: string | null = null;
    try {
      const res = await fetch("/api/chat/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: prompt }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setSendError(errData.error || "ไม่สามารถเชื่อมต่อ AI Assistant ได้");
        if (!promptOverride) setText(prompt);
        return;
      }

      if (!res.body) {
        setSendError("ไม่ได้รับข้อมูลตอบกลับจาก AI");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const handleSseBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = "message";
        const dataLines: string[] = [];
        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;
        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(dataLines.join("\n"));
        } catch {
          return;
        }

        if (eventName === "user_message" && payload.message) {
          const uMsg = payload.message as ChatMessageItem;
          confirmedUserMsgId = uMsg.id;
          setAiMessages((prev) => [...prev, uMsg]);
        } else if (eventName === "status" && typeof payload.text === "string") {
          setAiToolStatus(payload.text);
        } else if (eventName === "delta" && typeof payload.text === "string") {
          setAiToolStatus("");
          setAiStreamingText((prev) => prev + payload.text);
        } else if (eventName === "done") {
          const aiMsg = payload.message as ChatMessageItem | undefined;
          if (aiMsg) {
            setAiMessages((prev) => [...prev, aiMsg]);
          }
          const q = payload.quota as
            | {
                dailyLimit?: number;
                usedToday?: number;
                remainingToday?: number | null;
              }
            | undefined;
          if (q) {
            if (typeof q.dailyLimit === "number") setAiDailyLimit(q.dailyLimit);
            if (typeof q.usedToday === "number") setAiUsedToday(q.usedToday);
            if (
              typeof q.remainingToday === "number" ||
              q.remainingToday === null
            ) {
              setAiRemainingToday(q.remainingToday);
            }
          }
          setAiStreamingText("");
          setAiToolStatus("");
        } else if (eventName === "error") {
          setSendError(
            typeof payload.error === "string"
              ? payload.error
              : "เกิดข้อผิดพลาดในการสร้างคำตอบ"
          );
          const refundedId =
            typeof payload.refundedUserMessageId === "string"
              ? payload.refundedUserMessageId
              : null;
          if (refundedId || confirmedUserMsgId) {
            const targetId = refundedId || confirmedUserMsgId;
            if (refundedId) {
              setAiMessages((prev) => prev.filter((m) => m.id !== targetId));
            }
          }
          setAiStreamingText("");
          setAiToolStatus("");
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
          if (block.trim()) handleSseBlock(block);
        }
      }
      if (buffer.trim()) {
        handleSseBlock(buffer);
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setSendError("เกิดข้อผิดพลาดในการเชื่อมต่อ AI Assistant");
      }
    } finally {
      aiAbortRef.current = null;
      setSending(false);
      setAiStreamingText("");
      setAiToolStatus("");
    }
  }

  async function handleClearAiHistory() {
    if (clearingAi || aiMessages.length === 0) return;
    if (!window.confirm("ต้องการล้างประวัติการสนทนากับ Thesis AI Assistant ทั้งหมดใช่หรือไม่?")) {
      return;
    }
    setClearingAi(true);
    try {
      const res = await fetch("/api/chat/ai", { method: "DELETE" });
      if (res.ok) {
        setAiMessages([]);
        setSendError("");
      }
    } finally {
      setClearingAi(false);
    }
  }

  async function handleCopyAiText(messageId: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(messageId);
      setTimeout(() => {
        setCopiedMsgId((prev) => (prev === messageId ? null : prev));
      }, 1800);
    } catch {
      // clipboard unavailable
    }
  }

  async function handleSend(e?: FormEvent) {
    if (e) e.preventDefault();
    if (!selectedPeerId || sending) return;
    if (selectedPeerId === AI_CONTACT_ID) {
      await handleSendAi();
      return;
    }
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
    if (isAiSelected) {
      const res = await fetch(
        `/api/chat/ai?messageId=${encodeURIComponent(messageId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setAiMessages((prev) => prev.filter((m) => m.id !== messageId));
      }
      return;
    }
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

  const showAiContactInList = useMemo(() => {
    if (!showAiContact) return false;
    if (contactFilter === "MASTER" || contactFilter === "DOCTORAL") {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [
      AI_CONTACT_META.name,
      AI_CONTACT_META.subtitle,
      "ai",
      "agent",
      "bot",
      "ผู้ช่วย",
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  }, [showAiContact, contactFilter, search]);

  const lastAiMessage = useMemo(
    () => (aiMessages.length > 0 ? aiMessages[aiMessages.length - 1] : null),
    [aiMessages]
  );

  // Group messages by Thai calendar date for clean day dividers
  const groupedMessages = useMemo(() => {
    const groups: { dateLabel: string; items: ChatMessageItem[] }[] = [];
    for (const m of activeMessages) {
      const dateLabel = formatThaiDate(m.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.dateLabel !== dateLabel) {
        groups.push({ dateLabel, items: [m] });
      } else {
        last.items.push(m);
      }
    }
    return groups;
  }, [activeMessages]);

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
              if (selectedPeerId === AI_CONTACT_ID) {
                fetchAiHistory(false);
              } else if (selectedPeerId) {
                fetchMessages(selectedPeerId, false);
              }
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
            {/* Pinned Virtual AI Contact */}
            {showAiContactInList && (
              <button
                type="button"
                onClick={() => setSelectedPeerId(AI_CONTACT_ID)}
                className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                  isAiSelected
                    ? "bg-violet-50/90 border-l-4 border-l-violet-600"
                    : "bg-gradient-to-r from-violet-50/50 via-indigo-50/30 to-white hover:from-violet-50/80"
                }`}
              >
                <div className="relative shrink-0 mt-0.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm ring-2 ring-violet-100">
                    <Bot className="h-5 w-5" />
                  </div>
                  <span
                    title={
                      !aiEnabled
                        ? "ปิดใช้งานอยู่"
                        : aiConfigured
                        ? "พร้อมช่วยเหลือ 24 ชม."
                        : "ยังไม่พร้อมใช้งาน"
                    }
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                      !aiEnabled
                        ? "bg-slate-300"
                        : aiConfigured
                        ? "bg-emerald-500"
                        : "bg-amber-400"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900 truncate">
                      {AI_CONTACT_META.name}
                      <Sparkles className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                    </span>
                    {lastAiMessage && (
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelativeThaiTime(lastAiMessage.createdAt)}
                      </span>
                    )}
                  </div>

                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className="rounded-full border border-violet-200 bg-violet-100/80 px-1.5 py-0 text-[9px] font-bold text-violet-800">
                      {AI_CONTACT_META.badgeLabel}
                    </span>
                    <span className="rounded-full border border-indigo-200 bg-white px-1.5 py-0 text-[9px] font-semibold text-indigo-700">
                      {!aiEnabled
                        ? "ปิดใช้งานอยู่"
                        : AI_CONTACT_META.relationLabel}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-slate-500 truncate">
                    {lastAiMessage ? (
                      <>
                        {lastAiMessage.senderId === user.id ? "คุณ: " : ""}
                        {lastAiMessage.content}
                      </>
                    ) : (
                      <span className="text-violet-700/80">
                        {isStudent
                          ? "ถามแผนงาน เตรียมพบอาจารย์ เช็กเกณฑ์จบได้ทันที"
                          : "สรุปภาพรวมนักศึกษา เตรียม Brief และร่าง Meeting Note"}
                      </span>
                    )}
                  </p>
                </div>
              </button>
            )}

            {loadingContacts ? (
              <div className="p-6 text-center text-xs text-slate-400">
                กำลังโหลดรายชื่อ...
              </div>
            ) : filteredContacts.length === 0 && !showAiContactInList ? (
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
          {!selectedPeer && !isAiSelected ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-3">
                <MessageCircle className="h-8 w-8" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                เลือกผู้สนทนาจากรายชื่อด้านซ้าย
              </h3>
              <p className="mt-1 max-w-md text-xs sm:text-sm text-slate-500">
                {isStudent
                  ? "คุณสามารถเลือกสนทนากับ Thesis AI Assistant หรืออาจารย์ที่ปรึกษาได้ทั้งตอนออนไลน์และฝากข้อความออฟไลน์"
                  : "เลือก Thesis AI Assistant นักศึกษา ป.โท / ป.เอก หรืออาจารย์ร่วมวิจัยเพื่อสนทนาและส่งลิงก์เอกสาร"}
              </p>
              {showAiContact && (
                <button
                  type="button"
                  onClick={() => setSelectedPeerId(AI_CONTACT_ID)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:from-violet-700 hover:to-indigo-700 transition-all"
                >
                  <Sparkles className="h-4 w-4" />
                  เริ่มคุยกับ Thesis AI Assistant
                </button>
              )}
            </div>
          ) : isAiSelected ? (
            <>
              {/* AI Conversation Header */}
              <div className="border-b border-violet-200/80 bg-gradient-to-r from-violet-50/70 via-white to-white px-4 py-3 flex items-center justify-between gap-3">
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
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
                      <Bot className="h-5 w-5" />
                    </div>
                    <span
                      className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                        aiEnabled && aiConfigured
                          ? "bg-emerald-500"
                          : "bg-amber-400"
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {AI_CONTACT_META.name}
                      </h3>
                      <span className="rounded-full border border-violet-200 bg-violet-100 px-2 py-0 text-[10px] font-bold text-violet-800">
                        {AI_CONTACT_META.badgeLabel}
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                      {aiEnabled ? (
                        <span className="text-slate-600">
                          {aiDailyLimit > 0 ? (
                            <>
                              โควต้าวันนี้:{" "}
                              <strong className="text-violet-700 tabular-nums">
                                เหลือ {aiRemainingToday ?? Math.max(0, aiDailyLimit - aiUsedToday)}/{aiDailyLimit} ครั้ง
                              </strong>
                            </>
                          ) : (
                            <span className="text-emerald-700 font-semibold">
                              พร้อมช่วย 24 ชม. · ไม่จำกัดโควต้า
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-rose-600 font-semibold">
                          ผู้ดูแลระบบปิดใช้งานชั่วคราว
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {aiMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAiHistory}
                      disabled={clearingAi || sending}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600 disabled:opacity-50 transition-colors"
                      title="ล้างประวัติการสนทนากับ AI"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">ล้างประวัติคุย</span>
                    </button>
                  )}
                </div>
              </div>

              {/* AI Messages Feed */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                <div className="mx-auto max-w-2xl rounded-xl border border-violet-200/70 bg-white/90 px-3.5 py-2 text-center text-[11px] text-slate-600">
                  <strong className="text-violet-800">Thesis AI Assistant</strong>{" "}
                  วิเคราะห์ข้อมูลในระบบตามสิทธิ์บทบาทของคุณ (โหมดอ่านอย่างเดียว ไม่แก้ไขฐานข้อมูล) ·{" "}
                  {getChatRetentionLabel(retentionDays)}
                </div>

                {!aiEnabled && (
                  <div className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 space-y-1">
                    <p className="font-bold">ผู้ดูแลระบบปิดใช้งาน AI Assistant ชั่วคราว</p>
                    {user.role === "ADMIN" && (
                      <p>
                        คุณสามารถเปิดใช้งานได้อีกครั้งที่{" "}
                        <Link
                          href="/advisor?tab=branding"
                          className="underline font-semibold text-rose-900"
                        >
                          ตั้งค่าเว็บไซต์ (Branding &amp; System Settings)
                        </Link>
                      </p>
                    )}
                  </div>
                )}

                {aiEnabled && !aiConfigured && (
                  <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-1">
                    <p className="font-bold">ระบบผู้ช่วยวิจัย AI ยังไม่พร้อมใช้งานชั่วคราว</p>
                    <p>
                      กรุณาติดต่อผู้ดูแลระบบเพื่อตรวจสอบการตั้งค่าการเชื่อมต่อ AI บนเซิร์ฟเวอร์
                    </p>
                  </div>
                )}

                {activeLoadingMessages ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    กำลังโหลดประวัติการสนทนากับ AI...
                  </div>
                ) : activeMessages.length === 0 && !aiStreamingText && !aiToolStatus ? (
                  <div className="mx-auto max-w-xl py-6 text-center space-y-4">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md">
                      <Sparkles className="h-7 w-7" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-base font-bold text-slate-900">
                        สวัสดีครับ {user.name} 👋
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-500">
                        {isStudent
                          ? "ผมสามารถอ่านข้อมูลความคืบหน้าวิทยานิพนธ์ เกณฑ์จบ บันทึกพบอาจารย์ และประกาศหลักสูตรของคุณเพื่อช่วยวางแผนวิจัยได้ครับ"
                          : "ผมสามารถช่วยสรุปภาพรวมนักศึกษาในความดูแล ชี้กลุ่มเสี่ยงล่าช้า เตรียม Brief ก่อนพบนักศึกษา และร่างบันทึกการให้คำปรึกษาได้ครับ"}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left pt-1">
                      {aiQuickPrompts.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          disabled={sending || !aiEnabled || !aiConfigured}
                          onClick={() => handleSendAi(item.prompt)}
                          className="rounded-xl border border-violet-200/80 bg-white p-3 text-left hover:border-violet-400 hover:bg-violet-50/50 disabled:opacity-50 transition-all shadow-sm"
                        >
                          <p className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                            {item.label}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">
                            {item.prompt}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {groupedMessages.map((group) => (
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
                                <div className="mb-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
                                  <Bot className="h-4 w-4" />
                                </div>
                              )}

                              <div
                                className={`flex flex-col max-w-[86%] sm:max-w-[76%] ${
                                  isMine ? "items-end" : "items-start"
                                }`}
                              >
                                <div
                                  className={`group flex items-end gap-1.5 ${
                                    isMine ? "flex-row" : "flex-row-reverse"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMessage(m.id)}
                                    title="ลบข้อความนี้"
                                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-opacity shrink-0"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>

                                  <div
                                    className={`rounded-2xl px-3.5 py-2.5 shadow-sm ${
                                      isMine
                                        ? "bg-indigo-600 text-white rounded-br-md"
                                        : "bg-white border border-violet-200/80 text-slate-800 rounded-bl-md"
                                    }`}
                                  >
                                    {isMine ? (
                                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                                        {m.content}
                                      </p>
                                    ) : (
                                      <AiMessageContent content={m.content} />
                                    )}
                                  </div>
                                </div>

                                <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-slate-400">
                                  <span title={formatThaiDateTime(m.createdAt)}>
                                    {formatThaiTimeOnly(m.createdAt)}
                                  </span>
                                  {!isMine && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopyAiText(m.id, m.content)
                                      }
                                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 hover:bg-slate-200/70 hover:text-indigo-700 transition-colors"
                                    >
                                      {copiedMsgId === m.id ? (
                                        <>
                                          <Check className="h-3 w-3 text-emerald-600" />
                                          <span className="text-emerald-700 font-semibold">
                                            คัดลอกแล้ว
                                          </span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-3 w-3" />
                                          <span>คัดลอก</span>
                                        </>
                                      )}
                                    </button>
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
                    ))}

                    {/* Live AI Streaming / Tool Status Bubble */}
                    {(sending || aiStreamingText || aiToolStatus) && (
                      <div className="flex items-end gap-2 justify-start">
                        <div className="mb-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
                          <Bot className="h-4 w-4" />
                        </div>
                        <div className="max-w-[86%] sm:max-w-[76%] rounded-2xl rounded-bl-md border border-violet-200 bg-white px-3.5 py-2.5 shadow-sm space-y-2">
                          {aiToolStatus && (
                            <div className="inline-flex items-center gap-2 rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
                              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                              <span>{aiToolStatus}</span>
                            </div>
                          )}
                          {aiStreamingText ? (
                            <div>
                              <AiMessageContent content={aiStreamingText} />
                              <span className="inline-block h-3.5 w-1.5 ml-0.5 bg-violet-600 animate-pulse align-middle rounded-sm" />
                            </div>
                          ) : (
                            !aiToolStatus && (
                              <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-600" />
                                <span>กำลังวิเคราะห์คำตอบ...</span>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* AI Composer */}
              <form
                onSubmit={handleSend}
                className="border-t border-slate-200 bg-white p-3 sm:p-3.5 space-y-2"
              >
                {sendError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                    {sendError}
                  </p>
                )}

                {activeMessages.length > 0 && aiEnabled && aiConfigured && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {aiQuickPrompts.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        disabled={sending}
                        onClick={() => handleSendAi(item.prompt)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50/60 px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50 transition-colors"
                      >
                        <Sparkles className="h-3 w-3" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <textarea
                    rows={1}
                    value={text}
                    disabled={!aiEnabled || !aiConfigured || sending}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      !aiEnabled
                        ? "ผู้ดูแลระบบปิดใช้งาน AI Assistant ชั่วคราว"
                        : !aiConfigured
                        ? "ระบบผู้ช่วย AI ยังไม่พร้อมใช้งานชั่วคราว"
                        : "ถาม Thesis AI Assistant ได้เลย... (กด Enter เพื่อส่ง)"
                    }
                    className="flex-1 max-h-28 resize-none rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-60"
                  />

                  <button
                    type="submit"
                    disabled={
                      sending || !aiEnabled || !aiConfigured || !text.trim()
                    }
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 text-xs sm:text-sm font-semibold text-white hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50 transition-all shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">ถาม AI</span>
                  </button>
                </div>

                <p className="text-[10px] text-slate-400">
                  คำตอบสร้างโดย AI เพื่อช่วยวางแผนและสรุปข้อมูลเบื้องต้น กรุณาตรวจสอบความถูกต้องกับอาจารย์ที่ปรึกษาหรือประกาศอย่างเป็นทางการของหลักสูตรอีกครั้ง
                </p>
              </form>
            </>
          ) : selectedPeer ? (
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
          ) : null}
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
