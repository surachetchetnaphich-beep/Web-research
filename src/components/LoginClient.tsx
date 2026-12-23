"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import type { SiteBranding } from "@/types/thesis";
import { getAccentTheme } from "@/lib/branding-client";
import { PDPA_POLICY_VERSION } from "@/lib/pdpa";
import ThemeToggle from "@/components/ThemeToggle";
import PdpaNoticeContent from "@/components/PdpaNoticeContent";
import { clearAnnouncementBarDismissals } from "@/lib/announcement-bar";

export default function LoginClient({ branding }: { branding: SiteBranding }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pdpaAccepted, setPdpaAccepted] = useState(false);
  const [pdpaModalOpen, setPdpaModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const theme = getAccentTheme(branding.accentColor);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!pdpaAccepted) {
      setError(
        "กรุณาติ๊กยืนยันรับทราบประกาศความเป็นส่วนตัว (PDPA) ก่อนเข้าสู่ระบบ"
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          pdpaAccepted: true,
          pdpaVersion: PDPA_POLICY_VERSION,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }

      clearAnnouncementBarDismissals();
      router.push("/");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle showLabel />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-7">
          {branding.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logoUrl}
              alt={branding.siteName}
              className="h-14 w-14 rounded-2xl object-contain border border-slate-200 bg-white p-1.5 shadow-sm mb-3"
            />
          ) : (
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm mb-3 ${theme.brandBgClass}`}
            >
              <GraduationCap className="h-7 w-7" />
            </div>
          )}

          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {branding.siteName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            {branding.siteSubtitle}
          </p>
          {branding.academicTerm && (
            <span
              className={`mt-2.5 inline-block rounded-full border px-3 py-0.5 text-xs font-semibold ${theme.pillClass}`}
            >
              {branding.academicTerm}
            </span>
          )}
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              อีเมล (Email)
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.ac.th"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              รหัสผ่าน (Password)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่านของคุณ"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* PDPA Privacy Notice Consent Checkbox */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pdpaAccepted}
                onChange={(e) => {
                  setPdpaAccepted(e.target.checked);
                  if (e.target.checked && error.includes("PDPA")) {
                    setError("");
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
              />
              <span className="text-xs leading-relaxed text-slate-700">
                ข้าพเจ้าได้อ่านและรับทราบ{" "}
                <button
                  type="button"
                  onClick={() => setPdpaModalOpen(true)}
                  className="font-bold text-indigo-700 underline underline-offset-2 hover:text-indigo-800"
                >
                  ประกาศความเป็นส่วนตัว (PDPA)
                </button>{" "}
                และข้อตกลงการใช้งานระบบ รวมถึงรับทราบข้อควรระวังในการไม่กรอกข้อมูลส่วนบุคคลอ่อนไหวในช่องแชต AI
              </span>
            </label>
            <div className="flex items-center justify-between pl-6 text-[11px]">
              <button
                type="button"
                onClick={() => setPdpaModalOpen(true)}
                className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
              >
                <FileText className="h-3 w-3" />
                อ่านรายละเอียด PDPA (7 ข้อ)
              </button>
              <Link
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-700"
              >
                เปิดหน้าเต็ม
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !pdpaAccepted}
            className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${theme.brandBgClass} ${theme.brandHoverClass}`}
          >
            {loading ? "กำลังตรวจสอบสิทธิ์..." : "ยืนยันและเข้าสู่ระบบ"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
            รองรับ 4 ระดับสิทธิ์: ผู้ดูแลระบบ · อาจารย์ที่ปรึกษาหลัก · ที่ปรึกษาร่วม · นักศึกษา
          </p>
          <p className="text-[11px] text-slate-400">{branding.contactNote}</p>
        </div>
      </div>

      {/* PDPA Privacy Notice Modal */}
      {pdpaModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="ประกาศความเป็นส่วนตัว (PDPA)"
        >
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPdpaModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 bg-slate-50/50">
              <PdpaNoticeContent branding={branding} compact />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3.5">
              <Link
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700"
              >
                เปิดอ่านในแท็บใหม่
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPdpaModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  ปิด
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPdpaAccepted(true);
                    setPdpaModalOpen(false);
                    if (error.includes("PDPA")) setError("");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors ${theme.brandBgClass} ${theme.brandHoverClass}`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  รับทราบและยอมรับ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
