export const CHAT_RETENTION_OPTIONS: {
  days: number;
  label: string;
  hint: string;
}[] = [
  {
    days: 7,
    label: "7 วัน",
    hint: "ประหยัดพื้นที่สูงสุด เหมาะสำหรับแชตสั้นรายสัปดาห์",
  },
  { days: 14, label: "14 วัน", hint: "เก็บย้อนหลัง 2 สัปดาห์" },
  {
    days: 30,
    label: "30 วัน (แนะนำ)",
    hint: "สมดุลระหว่างการดูย้อนหลังและประหยัดพื้นที่",
  },
  { days: 60, label: "60 วัน", hint: "เก็บย้อนหลังประมาณ 2 เดือน" },
  { days: 90, label: "90 วัน", hint: "เก็บย้อนหลังประมาณ 1 ไตรมาส" },
  { days: 180, label: "180 วัน", hint: "เก็บย้อนหลังประมาณ 1 ภาคการศึกษา" },
  {
    days: 0,
    label: "ไม่ลบอัตโนมัติ (เก็บถาวร)",
    hint: "เก็บข้อความทั้งหมดจนกว่าจะลบด้วยตนเอง",
  },
];

export function getChatRetentionLabel(days: number): string {
  if (!days || days <= 0) return "เก็บถาวร (ไม่ลบอัตโนมัติ)";
  return `เก็บย้อนหลัง ${days} วัน แล้วลบอัตโนมัติ`;
}
