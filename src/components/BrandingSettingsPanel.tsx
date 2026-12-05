"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Database,
  Download,
  GraduationCap,
  Image as ImageIcon,
  Lock,
  Palette,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { AccentColor, SiteBranding } from "@/types/thesis";
import { ACCENT_OPTIONS, getAccentTheme } from "@/lib/branding-client";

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
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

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
