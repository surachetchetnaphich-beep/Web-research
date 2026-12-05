import type { FeedbackCategory, FeedbackStatus } from "@/types/thesis";

export const FEEDBACK_CATEGORIES: Record<
  FeedbackCategory,
  { label: string; short: string; badgeClass: string }
> = {
  RESEARCH: {
    label: "ปัญหาการทำวิจัย / ข้อมูล / เครื่องมือ",
    short: "ปัญหาการวิจัย",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  COORDINATION: {
    label: "การนัดหมาย / การสื่อสาร / การประสานงาน",
    short: "การประสานงาน",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  WELLBEING: {
    label: "ภาระงาน / ความเครียด / ต้องการคำปรึกษาพิเศษ",
    short: "ดูแลนักศึกษา",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
  },
  SYSTEM_BUG: {
    label: "ปัญหาการใช้งานเว็บไซต์ / บั๊กในระบบ",
    short: "ปัญหาระบบเว็บ",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  COMPLAINT: {
    label: "ประเด็นละเอียดอ่อน / ข้อเสนอแนะอื่นๆ",
    short: "ข้อเสนอแนะอื่นๆ",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  GENERAL: {
    label: "ประเมินความพึงพอใจระบบ",
    short: "ประเมินระบบ",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
};

export const ISSUE_CATEGORY_KEYS: FeedbackCategory[] = [
  "RESEARCH",
  "COORDINATION",
  "WELLBEING",
  "SYSTEM_BUG",
  "COMPLAINT",
];

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  OPEN: {
    label: "รอรับเรื่อง",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  IN_PROGRESS: {
    label: "กำลังดำเนินการ",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-500",
  },
  RESOLVED: {
    label: "ดำเนินการแล้ว",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
};
