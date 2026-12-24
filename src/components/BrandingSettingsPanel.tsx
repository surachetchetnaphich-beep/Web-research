"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  Bot,
  CheckCircle2,
  Database,
  Download,
  GraduationCap,
  Image as ImageIcon,
  Link2,
  Lock,
  Megaphone,
  Palette,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  AccentColor,
  AnnouncementBarConfig,
  AnnouncementBarMode,
  AnnouncementBarTone,
  SiteBranding,
  TargetDegree,
} from "@/types/thesis";
import { ACCENT_OPTIONS, getAccentTheme } from "@/lib/branding-client";
import {
  ANNOUNCEMENT_BAR_TONE_OPTIONS,
  DEFAULT_ANNOUNCEMENT_BAR,
  DEFAULT_RESEARCH_QUOTES,
  MAX_ANNOUNCEMENT_QUOTES,
} from "@/lib/announcement-bar";
import {
  AI_CUSTOM_PROMPT_MAX_LENGTH,
  AI_CUSTOM_PROMPT_PRESETS,
} from "@/lib/ai-agent-shared";
import AnnouncementBar from "@/components/AnnouncementBar";

interface BrandingSettingsPanelProps {
  initialBranding: SiteBranding;
}

export default function BrandingSettingsPanel({
  initialBranding,
}: BrandingSettingsPanelProps) {
  const router = useRouter();
  const [siteName, setSiteName] = useState(initialBranding.siteName);
  const [siteSubtitle, setSiteSubtitle] = useState(initialBranding.siteSubtitle);
  const [academicTerm, setAcademicTerm] = useState(initialBranding.academicTerm);
  const [contactNote, setContactNote] = useState(initialBranding.contactNote);
  const [logoUrl, setLogoUrl] = useState(initialBranding.logoUrl || "");
  const [accentColor, setAccentColor] = useState<AccentColor>(
    initialBranding.accentColor
  );
  const [allowPeerLinkSharing, setAllowPeerLinkSharing] = useState(
    initialBranding.allowPeerLinkSharing
  );
  const [mentorThresholdPercent, setMentorThresholdPercent] = useState<number>(
    initialBranding.mentorThresholdPercent ?? 50
  );
  const [aiAgentEnabled, setAiAgentEnabled] = useState<boolean>(
    initialBranding.aiAgentEnabled ?? true
  );
  const [aiAgentDailyLimit, setAiAgentDailyLimit] = useState<number>(
    initialBranding.aiAgentDailyLimit ?? 30
  );
  const [aiDailyTokenLimit, setAiDailyTokenLimit] = useState<number>(
    initialBranding.aiDailyTokenLimit ?? 0
  );
  const [aiAgentCustomPrompt, setAiAgentCustomPrompt] = useState<string>(
    initialBranding.aiAgentCustomPrompt ?? ""
  );
  const [aiServerStatus, setAiServerStatus] = useState<{
    configured: boolean;
    model: string;
  } | null>(null);
  const [announcementBar, setAnnouncementBar] = useState<AnnouncementBarConfig>(
    () => ({
      ...(initialBranding.announcementBar || DEFAULT_ANNOUNCEMENT_BAR),
      quotes:
        initialBranding.announcementBar?.quotes?.length > 0
          ? [...initialBranding.announcementBar.quotes]
          : [...DEFAULT_RESEARCH_QUOTES],
    })
  );
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (typeof data.aiConfigured === "boolean") {
          setAiServerStatus({
            configured: data.aiConfigured,
            model: String(data.aiModel || "gemini-2.5-flash"),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function updateAnnBar<K extends keyof AnnouncementBarConfig>(
    key: K,
    value: AnnouncementBarConfig[K]
  ) {
    setAnnouncementBar((prev) => ({ ...prev, [key]: value }));
  }

  function handleQuoteChange(index: number, value: string) {
    setAnnouncementBar((prev) => {
      const next = [...prev.quotes];
      next[index] = value;
      return { ...prev, quotes: next };
    });
  }

  function handleAddQuote() {
    setAnnouncementBar((prev) => {
      if (prev.quotes.length >= MAX_ANNOUNCEMENT_QUOTES) return prev;
      return { ...prev, quotes: [...prev.quotes, ""] };
    });
  }

  function handleRemoveQuote(index: number) {
    setAnnouncementBar((prev) => {
      if (prev.quotes.length <= 1) return prev;
      return { ...prev, quotes: prev.quotes.filter((_, i) => i !== index) };
    });
  }

  function handleResetDefaultQuotes() {
    setAnnouncementBar((prev) => ({
      ...prev,
      quotes: [...DEFAULT_RESEARCH_QUOTES],
    }));
  }

  const theme = getAccentTheme(accentColor);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSuccess("");
    setError("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteName,
          siteSubtitle,
          academicTerm,
          contactNote,
          logoUrl,
          accentColor,
          allowPeerLinkSharing,
          mentorThresholdPercent,
          aiAgentEnabled,
          aiAgentDailyLimit,
          aiDailyTokenLimit,
          aiAgentCustomPrompt,
          announcementBar,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถบันทึกการตั้งค่าได้");
        return;
      }
      setSuccess(
        "บันทึกชื่อหลักสูตรและเอกลักษณ์เว็บไซต์เรียบร้อยแล้ว — อัปเดตแสดงผลทุกหน้าทันที!"
      );
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Settings Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Palette className="h-4 w-4 text-purple-700" />
            ตั้งค่าชื่อกลุ่มวิจัย / หลักสูตร และเอกลักษณ์เว็บไซต์ (Branding)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            ข้อความ โลโก้ และโทนสีที่ตั้งค่าไว้จะแสดงบนหน้า Login, แถบเมนูทุกหน้า และชื่อแท็บเบราว์เซอร์ทันที
          </p>
        </div>

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {success}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ชื่อระบบ / ชื่อกลุ่มวิจัย / ชื่อหลักสูตร *
          </label>
          <input
            type="text"
            required
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            placeholder="เช่น กลุ่มวิจัย AI & Data Science หรือ ป.โท วิทยาการคอมพิวเตอร์"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            คำอธิบายย่อย / ชื่อคณะหรือมหาวิทยาลัย
          </label>
          <input
            type="text"
            value={siteSubtitle}
            onChange={(e) => setSiteSubtitle(e.target.value)}
            placeholder="เช่น ระบบติดตามความคืบหน้าวิทยานิพนธ์ คณะวิทยาศาสตร์ มหาวิทยาลัย..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ภาคการศึกษา / รุ่นนักศึกษา (ไม่บังคับ)
          </label>
          <input
            type="text"
            value={academicTerm}
            onChange={(e) => setAcademicTerm(e.target.value)}
            placeholder="เช่น ภาคการศึกษาที่ 2/2569 · รุ่น 67"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
            <ImageIcon className="h-3.5 w-3.5 text-slate-500" />
            URL รูปโลโก้สถาบัน / ห้องแล็บ (ไม่บังคับ)
          </label>
          <input
            type="text"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://example.com/logo.png (เว้นว่างไว้เพื่อใช้ไอคอนหมวกรับปริญญา)"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            โทนสีประจำหลักสูตร / สถาบัน
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ACCENT_OPTIONS.map((opt) => {
              const selected = accentColor === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setAccentColor(opt.key)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all text-left ${
                    selected
                      ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full shrink-0 ${opt.swatchClass}`}
                  />
                  <span className="text-slate-800">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            ข้อความท้ายหน้า Login (ช่องทางติดต่อเมื่อลืมรหัสผ่าน)
          </label>
          <input
            type="text"
            value={contactNote}
            onChange={(e) => setContactNote(e.target.value)}
            placeholder="เช่น หากพบปัญหาการใช้งาน ติดต่อ อ.ดร.... หรือ LINE กลุ่มวิจัย"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        {/* Group Privacy Policy for Student Draft Links */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-950">
            <ShieldCheck className="h-4 w-4 text-amber-700" />
            นโยบายความเป็นส่วนตัวของลิงก์เอกสารนักศึกษา (ป้องกันการคัดลอกผลงาน)
          </div>
          <label className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-white px-3.5 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowPeerLinkSharing}
              onChange={(e) => setAllowPeerLinkSharing(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold text-slate-800">
                อนุญาตให้นักศึกษาแต่ละคนเลือกเปิด/ปิดการแชร์ลิงก์เอกสารให้เพื่อนเองได้
              </p>
              <p className="text-xs text-slate-500">
                {allowPeerLinkSharing ? (
                  "เปิดอยู่: นักศึกษาแต่ละคนตั้งค่าเป็น 'ส่วนตัว' เป็นค่าเริ่มต้น และสามารถกดเปิดแชร์ให้เพื่อนดูเองได้รายบุคคล"
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                    <Lock className="h-3 w-3" />
                    ปิดทั้งกลุ่ม: บล็อกไม่ให้นักศึกษาเห็นลิงก์ร่างเอกสารของกันและกันทุกคน (เห็นเฉพาะเจ้าของและอาจารย์เท่านั้น)
                  </span>
                )}
              </p>
            </div>
          </label>
        </div>

        {/* Peer Mentor Threshold Setting */}
        <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-violet-900">
              <Award className="h-4 w-4 text-violet-600" />
              เกณฑ์ % ความคืบหน้าสำหรับเครื่องหมาย Mentor (พี่เลี้ยงวิจัย)
            </div>
            <span className="rounded-full bg-violet-600 px-3 py-0.5 text-xs font-extrabold text-white tabular-nums">
              ≥ {mentorThresholdPercent}%
            </span>
          </div>

          <div className="rounded-xl border border-violet-200/80 bg-white p-3.5 space-y-2.5">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={mentorThresholdPercent}
                onChange={(e) =>
                  setMentorThresholdPercent(Number(e.target.value))
                }
                className="thesis-slider flex-1 bg-slate-200"
              />
              <div className="flex items-center gap-1 shrink-0">
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={mentorThresholdPercent}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (!Number.isNaN(n)) {
                      setMentorThresholdPercent(Math.max(10, Math.min(100, n)));
                    }
                  }}
                  className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-center text-sm font-bold tabular-nums focus:border-violet-500 focus:outline-none"
                />
                <span className="text-xs font-semibold text-slate-500">%</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              นักศึกษาที่มีความคืบหน้าเฉลี่ยรวม <strong>≥ {mentorThresholdPercent}%</strong> จะได้รับเครื่องหมาย{" "}
              <strong>Mentor</strong> อัตโนมัติ ส่วนนักศึกษาที่ต่ำกว่า{" "}
              <strong>{mentorThresholdPercent}%</strong> จะเปิดช่องทางขอคำแนะนำจาก Mentor ได้ และ Mentor ที่ได้รับเลือกเป็นคำแนะนำที่เป็นประโยชน์สูงสุดมากที่สุดในกลุ่มจะได้เครื่องหมาย{" "}
              <strong>The Best Mentor</strong>
            </p>
          </div>
        </div>

        {/* AI Agent Contact in Chat Settings */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-sky-950">
              <Bot className="h-4 w-4 text-sky-600" />
              ผู้ช่วยวิจัย AI ในห้องแชต (Thesis AI Assistant · Gemini)
            </div>
            <label className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={aiAgentEnabled}
                onChange={(e) => setAiAgentEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>{aiAgentEnabled ? "เปิดใช้งาน" : "ปิดใช้งาน"}</span>
            </label>
          </div>

          <div className="rounded-xl border border-sky-200/80 bg-white p-3.5 space-y-3">
            {aiServerStatus && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  aiServerStatus.configured
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                    : "border-amber-200 bg-amber-50/80 text-amber-900"
                }`}
              >
                <span className="font-semibold">
                  {aiServerStatus.configured
                    ? `เชื่อมต่อ Gemini API พร้อมใช้งาน (${aiServerStatus.model})`
                    : "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน .env หรือ Vercel Environment Variables"}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-800">
                  โควต้าข้อความ AI สูงสุดต่อคนต่อวัน
                </p>
                <p className="text-[11px] text-slate-500">
                  ช่วยควบคุมการใช้งาน API (ใส่ 0 = ไม่จำกัดจำนวนครั้งต่อวัน, แนะนำ 20–50 ครั้ง)
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={aiAgentDailyLimit}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (!Number.isNaN(n)) {
                      setAiAgentDailyLimit(Math.max(0, Math.min(500, Math.round(n))));
                    }
                  }}
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm font-bold tabular-nums focus:border-sky-500 focus:outline-none"
                />
                <span className="text-xs font-semibold text-slate-500">
                  ครั้ง/วัน
                </span>
              </div>
            </div>

            {/* Global Daily System Token Cap */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    เพดาน Token สูงสุดต่อวันของทั้งระบบ (Daily System Token Cap)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    เมื่อใช้งานรวมทั้งระบบถึงเพดานที่ตั้งไว้ ระบบจะหยุดรับคำถาม AI อัตโนมัติจนกว่าจะขึ้นวันใหม่ (ใส่ 0 = ไม่จำกัด)
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={50000000}
                    step={50000}
                    value={aiDailyTokenLimit}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (!Number.isNaN(n)) {
                        setAiDailyTokenLimit(
                          Math.max(0, Math.min(50_000_000, Math.round(n)))
                        );
                      }
                    }}
                    className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right text-xs font-bold tabular-nums focus:border-sky-500 focus:outline-none"
                  />
                  <span className="text-xs font-semibold text-slate-500">
                    tokens/วัน
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "ไม่จำกัด", val: 0 },
                  { label: "200K", val: 200_000 },
                  { label: "500K (แนะนำ)", val: 500_000 },
                  { label: "1M", val: 1_000_000 },
                  { label: "2M", val: 2_000_000 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setAiDailyTokenLimit(opt.val)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                      aiDailyTokenLimit === opt.val
                        ? "border-sky-500 bg-sky-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-sky-300 hover:bg-sky-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Additional System Prompt (Custom Instructions for Admin) */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    คำสั่งเสริมเฉพาะหลักสูตรสำหรับ AI (Additional System Prompt)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    ไม่บังคับ — ใช้กำหนดมาตรฐานอ้างอิง (เช่น APA 7th / IEEE), เกณฑ์หลักสูตร หรือแนวทางแนะนำเฉพาะสาขา (ต่อท้ายกฎความปลอดภัยและจริยธรรมวิชาการหลัก)
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                  {aiAgentCustomPrompt.length}/{AI_CUSTOM_PROMPT_MAX_LENGTH}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-0.5">
                  แม่แบบสำเร็จรูป:
                </span>
                {AI_CUSTOM_PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setAiAgentCustomPrompt((prev) => {
                        const trimmed = prev.trim();
                        if (!trimmed) return preset.prompt;
                        const combined = `${trimmed}\n${preset.prompt}`;
                        return combined.slice(0, AI_CUSTOM_PROMPT_MAX_LENGTH);
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    {preset.label}
                  </button>
                ))}
                {aiAgentCustomPrompt.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAiAgentCustomPrompt("")}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    ล้างข้อความ
                  </button>
                )}
              </div>

              <textarea
                rows={4}
                maxLength={AI_CUSTOM_PROMPT_MAX_LENGTH}
                value={aiAgentCustomPrompt}
                onChange={(e) =>
                  setAiAgentCustomPrompt(
                    e.target.value.slice(0, AI_CUSTOM_PROMPT_MAX_LENGTH)
                  )
                }
                placeholder="เช่น ใช้รูปแบบการอ้างอิงตามมาตรฐาน APA 7th Edition, เน้นแนะนำนักศึกษา ป.โท เตรียมบทความตีพิมพ์ TCI กลุ่ม 1 และเตือนอัปเดตบันทึกรายบทก่อนเข้าพบอาจารย์ทุกครั้ง..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2 text-xs text-slate-800 leading-relaxed placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              AI Contact จะแสดงปักหมุดด้านบนสุดในหน้าห้องแชต (<code>/chat</code>) ใช้ได้ทุกบทบาทในโหมดอ่านอย่างเดียว (Read-only) โดยดึงข้อมูลตามสิทธิ์ RBAC และลบประวัติอัตโนมัติตามรอบการเก็บ Log แชตของระบบ
            </p>
          </div>
        </div>

        {/* Announcement Bar & Research Encouragement Quotes */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-950">
                <Megaphone className="h-4 w-4 text-indigo-600" />
                แถบประกาศด้านบน &amp; คำให้กำลังใจนักวิจัย (Announcement Bar)
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                แสดงแถบบางๆ ใต้เมนูทุกหน้าโดยไม่กินโควต้าฐานข้อมูลเพิ่ม (ใช้ Cache ร่วมกับการตั้งค่าระบบ)
              </p>
            </div>
            <label className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={announcementBar.enabled}
                onChange={(e) => updateAnnBar("enabled", e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>{announcementBar.enabled ? "เปิดแสดงผล" : "ปิดใช้งาน"}</span>
            </label>
          </div>

          <div
            className={`space-y-4 transition-opacity ${
              announcementBar.enabled ? "opacity-100" : "opacity-60"
            }`}
          >
            {/* Mode Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    key: "QUOTES" as AnnouncementBarMode,
                    title: "คำให้กำลังใจงานวิจัย",
                    desc: "สลับแสดงชุดข้อความให้กำลังใจ (ปรับแก้เองได้)",
                    icon: Sparkles,
                  },
                  {
                    key: "URGENT" as AnnouncementBarMode,
                    title: "ประกาศด่วน / เดดไลน์",
                    desc: "แจ้งกำหนดส่ง นัดหมายสำคัญ หรือลิงก์เร่งด่วน",
                    icon: Megaphone,
                  },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = announcementBar.mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => updateAnnBar("mode", m.key)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-indigo-500 bg-white ring-1 ring-indigo-500 shadow-sm"
                        : "border-slate-200 bg-white/70 hover:border-indigo-300"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">
                        {m.title}
                      </p>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        {m.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tone + Target Degree */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  โทนสีแถบประกาศ
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {ANNOUNCEMENT_BAR_TONE_OPTIONS.map((t) => {
                    const selected = announcementBar.tone === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() =>
                          updateAnnBar("tone", t.key as AnnouncementBarTone)
                        }
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all text-left ${
                          selected
                            ? "border-slate-900 bg-white ring-1 ring-slate-900"
                            : "border-slate-200 bg-white/80 hover:border-slate-300"
                        }`}
                      >
                        <span
                          className={`h-3 w-3 rounded-full shrink-0 ${t.swatchClass}`}
                        />
                        <span className="truncate text-slate-800">
                          {t.label.split(" ")[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    กลุ่มเป้าหมายที่แสดง
                  </label>
                  <select
                    value={announcementBar.targetDegree}
                    onChange={(e) =>
                      updateAnnBar(
                        "targetDegree",
                        e.target.value as TargetDegree
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="ALL">ทุกคน (ป.โท + ป.เอก + อาจารย์)</option>
                    <option value="MASTER">เฉพาะนักศึกษา ป.โท (และอาจารย์)</option>
                    <option value="DOCTORAL">เฉพาะนักศึกษา ป.เอก (และอาจารย์)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={announcementBar.dismissible}
                    onChange={(e) =>
                      updateAnnBar("dismissible", e.target.checked)
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>อนุญาตให้ผู้ใช้กดปิด (×) ซ่อนชั่วคราวได้</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รูปแบบการวิ่งข้อความ (Marquee)
                  </label>
                  <select
                    value={announcementBar.rotateSeconds}
                    onChange={(e) =>
                      updateAnnBar("rotateSeconds", Number(e.target.value))
                    }
                    title="ควบคุมความเร็วตัวหนังสือวิ่ง (ทำงานด้วย CSS ล้วน ไม่กินโควต้า DB)"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value={12}>วิ่งปกติ — อ่านสบายตา (แนะนำ)</option>
                    <option value={20}>วิ่งช้า — นุ่มนวลพิเศษ</option>
                    <option value={8}>วิ่งเร็ว — ดึงดูดสายตา</option>
                    <option value={0}>นิ่งไม่วิ่ง (กดเลื่อนเอง)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Mode-specific Content */}
            {announcementBar.mode === "URGENT" ? (
              <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ข้อความประกาศด่วน *
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={announcementBar.message}
                    onChange={(e) => updateAnnBar("message", e.target.value)}
                    placeholder="เช่น กำหนดส่งโครงร่างวิทยานิพนธ์ ภาค 1/2569 ภายในวันศุกร์นี้ เวลา 16:00 น."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                      <Link2 className="h-3 w-3 text-slate-400" />
                      ลิงก์แนบเพิ่มเติม (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      value={announcementBar.linkUrl || ""}
                      onChange={(e) =>
                        updateAnnBar("linkUrl", e.target.value || null)
                      }
                      placeholder="https://..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ข้อความปุ่มลิงก์
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={announcementBar.linkLabel}
                      onChange={(e) =>
                        updateAnnBar("linkLabel", e.target.value)
                      }
                      placeholder="ดูรายละเอียด"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      ชุดคำให้กำลังใจงานวิจัย ({announcementBar.quotes.length}/
                      {MAX_ANNOUNCEMENT_QUOTES} ชุด)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      แก้ไขข้อความ เพิ่มชุดใหม่ ลบ หรือคืนค่า 10 ชุดตัวอย่างเริ่มต้นได้ตามต้องการ
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetDefaultQuotes}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-indigo-700 transition-colors"
                      title="คืนค่าคำให้กำลังใจ 10 ชุดเริ่มต้น"
                    >
                      <RotateCcw className="h-3 w-3" />
                      คืนค่า 10 ชุด
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {announcementBar.quotes.map((quote, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="mt-2 w-6 shrink-0 text-right text-[11px] font-bold text-slate-400 tabular-nums">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        maxLength={280}
                        value={quote}
                        onChange={(e) => handleQuoteChange(idx, e.target.value)}
                        placeholder={`คำให้กำลังใจชุดที่ ${idx + 1}...`}
                        className="flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveQuote(idx)}
                        disabled={announcementBar.quotes.length <= 1}
                        aria-label={`ลบข้อความชุดที่ ${idx + 1}`}
                        className="mt-1 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {announcementBar.quotes.length < MAX_ANNOUNCEMENT_QUOTES && (
                  <button
                    type="button"
                    onClick={handleAddQuote}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100/70 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    เพิ่มคำให้กำลังใจชุดใหม่
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-purple-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-purple-800 disabled:opacity-50 transition-colors"
          >
            <Save className="h-4 w-4" />
            {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่าเว็บไซต์"}
          </button>
        </div>
      </form>

      {/* Right: Live Preview */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Sparkles className="h-4 w-4 text-amber-500" />
            ตัวอย่างการแสดงผลแบบเรียลไทม์ (Live Preview)
          </div>

          {/* Preview: Announcement Bar */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-400">
              แถบประกาศ / คำให้กำลังใจด้านบน (Announcement Bar)
            </p>
            {announcementBar.enabled ? (
              <AnnouncementBar config={announcementBar} previewMode />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-400 text-center">
                แถบประกาศด้านบนถูกปิดใช้งานอยู่
              </div>
            )}
          </div>

          {/* Preview: Navbar Brand */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-400">
              แถบด้านบน (Navbar)
            </p>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center gap-2.5 shadow-sm">
              {logoUrl.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl.trim()}
                  alt="Logo Preview"
                  className="h-9 w-9 rounded-xl object-contain border border-slate-200 p-1"
                />
              ) : (
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${theme.brandBgClass}`}
                >
                  <GraduationCap className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {siteName || "ชื่อระบบของคุณ"}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {academicTerm || siteSubtitle || "คำอธิบายย่อย"}
                </p>
              </div>
            </div>
          </div>

          {/* Preview: Login Header */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-400">
              ส่วนหัวหน้าเข้าสู่ระบบ (Login Page)
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-center space-y-2">
              {logoUrl.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl.trim()}
                  alt="Logo Preview"
                  className="mx-auto h-12 w-12 rounded-2xl object-contain border border-slate-200 bg-white p-1"
                />
              ) : (
                <div
                  className={`mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-white ${theme.brandBgClass}`}
                >
                  <GraduationCap className="h-6 w-6" />
                </div>
              )}
              <h3 className="text-base font-bold text-slate-900">
                {siteName || "ชื่อระบบของคุณ"}
              </h3>
              <p className="text-xs text-slate-500">
                {siteSubtitle || "คำอธิบายย่อย"}
              </p>
              {academicTerm && (
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.pillClass}`}
                >
                  {academicTerm}
                </span>
              )}
              <div className="pt-2">
                <div
                  className={`mx-auto w-36 rounded-lg py-1.5 text-xs font-semibold text-white ${theme.brandBgClass}`}
                >
                  เข้าสู่ระบบ
                </div>
              </div>
              <p className="pt-2 text-[10px] text-slate-400">{contactNote}</p>
            </div>
          </div>
        </div>

        {/* Full System JSON Backup Card (Admin only) */}
        <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/70 via-white to-white p-5 shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                สำรองข้อมูลระบบทั้งหมด (Full JSON Backup)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                ดาวน์โหลดข้อมูลบัญชีผู้ใช้ (ไม่รวมรหัสผ่าน), หัวข้อวิทยานิพนธ์ ป.โท/ป.เอก, บันทึกรายบท 1–5, เกณฑ์จบ, Meeting Notes, ข้อเสนอแนะ และข่าวสารทั้งหมดเก็บไว้ในเครื่องเป็นไฟล์ JSON
              </p>
            </div>
          </div>

          <a
            href="/api/admin/backup"
            download
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
          >
            <Download className="h-4 w-4" />
            ดาวน์โหลดไฟล์สำรองข้อมูล (.json)
          </a>
        </div>
      </div>
    </div>
  );
}
