import type { AccentColor, SiteBranding } from "@/types/thesis";
import {
  DEFAULT_DOCTORAL_MILESTONE_ITEMS,
  DEFAULT_MILESTONE_ITEMS,
} from "@/lib/thesis-utils";
import { DEFAULT_ANNOUNCEMENT_BAR } from "@/lib/announcement-bar";

export const DEFAULT_BRANDING: SiteBranding = {
  siteName: "ThesisTrack",
  siteSubtitle: "ระบบติดตามความคืบหน้าวิทยานิพนธ์ระดับบัณฑิตศึกษา",
  academicTerm: "",
  contactNote: "หากยังไม่มีบัญชีหรือลืมรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ (Admin)",
  logoUrl: null,
  accentColor: "indigo",
  allowPeerLinkSharing: true,
  milestoneDefinitions: DEFAULT_MILESTONE_ITEMS,
  doctoralMilestoneDefinitions: DEFAULT_DOCTORAL_MILESTONE_ITEMS,
  chatRetentionDays: 30,
  mentorThresholdPercent: 50,
  announcementBar: DEFAULT_ANNOUNCEMENT_BAR,
  aiAgentEnabled: true,
  aiAgentDailyLimit: 30,
  aiDailyTokenLimit: 0,
  aiAgentCustomPrompt: "",
};

export const ACCENT_OPTIONS: {
  key: AccentColor;
  label: string;
  swatchClass: string;
  brandBgClass: string;
  brandHoverClass: string;
  pillClass: string;
  activeNavClass: string;
}[] = [
  {
    key: "indigo",
    label: "น้ำเงินวิชาการ (Indigo)",
    swatchClass: "bg-indigo-600",
    brandBgClass: "bg-indigo-600",
    brandHoverClass: "hover:bg-indigo-700",
    pillClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    activeNavClass: "bg-indigo-50 text-indigo-700",
  },
  {
    key: "blue",
    label: "น้ำเงินเข้ม (Royal Blue)",
    swatchClass: "bg-blue-700",
    brandBgClass: "bg-blue-700",
    brandHoverClass: "hover:bg-blue-800",
    pillClass: "bg-blue-50 text-blue-700 border-blue-200",
    activeNavClass: "bg-blue-50 text-blue-700",
  },
  {
    key: "teal",
    label: "เขียวอมฟ้า (Teal)",
    swatchClass: "bg-teal-600",
    brandBgClass: "bg-teal-600",
    brandHoverClass: "hover:bg-teal-700",
    pillClass: "bg-teal-50 text-teal-700 border-teal-200",
    activeNavClass: "bg-teal-50 text-teal-700",
  },
  {
    key: "emerald",
    label: "เขียวสถาบัน (Emerald)",
    swatchClass: "bg-emerald-700",
    brandBgClass: "bg-emerald-700",
    brandHoverClass: "hover:bg-emerald-800",
    pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    activeNavClass: "bg-emerald-50 text-emerald-800",
  },
  {
    key: "rose",
    label: "แดงเลือดหมู (Crimson)",
    swatchClass: "bg-rose-800",
    brandBgClass: "bg-rose-800",
    brandHoverClass: "hover:bg-rose-900",
    pillClass: "bg-rose-50 text-rose-800 border-rose-200",
    activeNavClass: "bg-rose-50 text-rose-800",
  },
];

export function getAccentTheme(color?: string | null) {
  return (
    ACCENT_OPTIONS.find((opt) => opt.key === color) || ACCENT_OPTIONS[0]
  );
}
