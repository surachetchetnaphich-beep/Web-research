import Link from "next/link";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { getAccentTheme } from "@/lib/branding-client";
import PdpaNoticeContent from "@/components/PdpaNoticeContent";
import ThemeToggle from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const [session, branding] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
  ]);
  const theme = getAccentTheme(branding.accentColor);

  return (
    <div className="min-h-screen bg-slate-50 py-6 sm:py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={session ? "/" : "/login"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            {session ? "กลับหน้าหลัก" : "กลับหน้าเข้าสู่ระบบ"}
          </Link>
          <ThemeToggle showLabel />
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-8 shadow-sm space-y-6">
          <header className="flex items-center gap-3 border-b border-slate-100 pb-4">
            {branding.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={branding.logoUrl}
                alt={branding.siteName}
                className="h-11 w-11 rounded-xl object-contain border border-slate-200 bg-white p-1"
              />
            ) : (
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${theme.brandBgClass}`}
              >
                <GraduationCap className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 truncate">
                {branding.siteName} · {branding.siteSubtitle}
              </p>
            </div>
          </header>

          <PdpaNoticeContent branding={branding} />
        </div>
      </div>
    </div>
  );
}
