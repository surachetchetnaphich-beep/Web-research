import type { MilestoneDefinition, ThesisItem } from "@/types/thesis";
import {
  countCompletedMilestones,
  DEFAULT_MILESTONE_ITEMS,
  formatThaiDateTime,
  getStatusMeta,
} from "@/lib/thesis-utils";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadThesesCsv(
  theses: ThesisItem[],
  milestoneDefinitions: MilestoneDefinition[] = DEFAULT_MILESTONE_ITEMS,
  filePrefix = "thesis-progress"
) {
  const headers = [
    "รหัสนักศึกษา",
    "ชื่อ-นามสกุล",
    "อีเมล",
    "อาจารย์ที่ปรึกษาหลัก",
    "อาจารย์ที่ปรึกษาร่วม",
    "สาขาวิจัย",
    "ชื่อหัวข้อวิจัย (ไทย)",
    "ชื่อหัวข้อวิจัย (อังกฤษ)",
    "บทที่ 1 (%)",
    "บทที่ 2 (%)",
    "บทที่ 3 (%)",
    "บทที่ 4 (%)",
    "บทที่ 5 (%)",
    "เฉลี่ยรวม (%)",
    "เกณฑ์จบที่ผ่าน",
    "สถานะ",
    "วันนัดพบถัดไป",
    "รูปแบบนัดพบ",
    "สถานที่/ลิงก์ประชุม",
    "สิ่งที่ต้องเตรียมในครั้งต่อไป",
    "อัปเดตล่าสุด",
  ];

  const rows = theses.map((t) => {
    const doneMilestones = countCompletedMilestones(t, milestoneDefinitions);
    const statusLabel = getStatusMeta(t.status).label;
    const meetingMode =
      t.nextMeetingType === "ONLINE"
        ? "Online"
        : t.nextMeetingType === "IN_CLASS"
        ? "In-Class"
        : "-";

    return [
      t.student.studentCode || "-",
      t.student.name,
      t.student.email,
      t.advisor?.name || "-",
      t.coAdvisor?.name || "-",
      t.researchArea,
      t.titleTh,
      t.titleEn || "",
      t.chapter1,
      t.chapter2,
      t.chapter3,
      t.chapter4,
      t.chapter5,
      t.averageProgress,
      `${doneMilestones}/${milestoneDefinitions.length}`,
      statusLabel,
      t.nextMeetingAt ? formatThaiDateTime(t.nextMeetingAt) : "-",
      meetingMode,
      t.nextMeetingLocation || "-",
      t.nextAction || "-",
      formatThaiDateTime(t.lastAdvisorUpdate),
    ].map(escapeCsvCell);
  });

  // Add UTF-8 BOM (\uFEFF) so Excel on Windows displays Thai characters cleanly
  const csvContent =
    "\uFEFF" +
    [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join(
      "\r\n"
    );

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const today = new Date().toISOString().slice(0, 10);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${filePrefix}-${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
