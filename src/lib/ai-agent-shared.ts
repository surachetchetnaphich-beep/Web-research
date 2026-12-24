import type { UserRole } from "@/types/thesis";

export const AI_CONTACT_ID = "ai-thesis-agent";

export function buildAiChatPromptUrl(prompt: string): string {
  const params = new URLSearchParams({
    peer: AI_CONTACT_ID,
    prompt,
  });
  return `/chat?${params.toString()}`;
}

export const AI_CONTACT_META = {
  id: AI_CONTACT_ID,
  name: "Thesis AI Assistant",
  subtitle: "ผู้ช่วยวิจัยอัจฉริยะ",
  badgeLabel: "AI Agent",
  relationLabel: "ผู้ช่วยวิจัย 24 ชม.",
} as const;

export interface AiQuickPrompt {
  label: string;
  prompt: string;
}

export const AI_CUSTOM_PROMPT_MAX_LENGTH = 1500;

export interface AiCustomPromptPreset {
  id: string;
  label: string;
  prompt: string;
}

export const AI_CUSTOM_PROMPT_PRESETS: AiCustomPromptPreset[] = [
  {
    id: "cs-ieee",
    label: "สายวิทยาการคอมฯ / IEEE",
    prompt: [
      "- เน้นบริบทงานวิจัยสายวิทยาการคอมพิวเตอร์ เทคโนโลยีสารสนเทศ และปัญญาประดิษฐ์",
      "- ใช้รูปแบบการอ้างอิงมาตรฐาน IEEE Citation Style พร้อมแนะนำคำศัพท์เทคนิคภาษาอังกฤษกำกับคู่ภาษาไทย",
      "- เมื่อแนะนำการออกแบบการทดลอง ให้เน้นการกำหนด Dataset, Baseline, ตัวชี้วัดประเมินผล (Metrics เช่น Accuracy/F1/RMSE) และความสามารถในการทำซ้ำ (Reproducibility)",
    ].join("\n"),
  },
  {
    id: "apa7-social",
    label: "มาตรฐาน APA 7th / วิจัยสังคม-ศึกษาศาสตร์",
    prompt: [
      "- ใช้รูปแบบการอ้างอิงและบรรณานุกรมตามมาตรฐาน APA 7th Edition",
      "- ให้ความสำคัญกับความสอดคล้องของกรอบแนวคิดการวิจัย (Conceptual Framework), นิยามศัพท์เฉพาะ, การตรวจสอบคุณภาพเครื่องมือ (IOC / Cronbach's Alpha) และจริยธรรมการวิจัยในมนุษย์ (IRB)",
      "- ใช้ภาษาไทยวิชาการที่สุภาพ ชัดเจน และเป็นทางการตามแนวทางคู่มือบัณฑิตวิทยาลัย",
    ].join("\n"),
  },
  {
    id: "grad-policy",
    label: "เน้นเกณฑ์จบ & การตีพิมพ์ของหลักสูตร",
    prompt: [
      "- คอยเตือนนักศึกษา ป.โท เรื่องการเตรียมบทความตีพิมพ์ระดับชาติ/TCI กลุ่ม 1 หรือการประชุมวิชาการระดับชาติ และเตือนนักศึกษา ป.เอก เรื่องเกณฑ์ตีพิมพ์วารสารระดับนานาชาติ (Scopus/ISI) และสอบ QE",
      "- แนะนำให้นักศึกษาอัปเดตบันทึกรายบทและพิมพ์ไฟล์ PDF สรุปความคืบหน้าก่อนเข้าพบอาจารย์ที่ปรึกษาทุกครั้ง",
    ].join("\n"),
  },
];

export function getAiQuickPrompts(role: UserRole): AiQuickPrompt[] {
  if (role === "STUDENT") {
    return [
      {
        label: "สรุปแผนงานสัปดาห์นี้",
        prompt:
          "ช่วยสรุปความคืบหน้าวิทยานิพนธ์ของฉันตอนนี้ และแนะนำแผนงานที่ควรทำในสัปดาห์นี้แบบเป็นขั้นตอนหน่อย",
      },
      {
        label: "เตรียมตัวก่อนพบอาจารย์",
        prompt:
          "ช่วยเตรียมประเด็นสรุปและคำถามสำคัญก่อนเข้าพบอาจารย์ครั้งถัดไป โดยอิงจากบันทึกการประชุมและคอมเมนต์ล่าสุดของฉัน",
      },
      {
        label: "เช็กเกณฑ์จบ & ประกาศ",
        prompt:
          "ช่วยตรวจสอบเกณฑ์สำเร็จการศึกษาที่ฉันยังต้องทำ และสรุปประกาศหรือแบบฟอร์มล่าสุดที่เกี่ยวข้องกับหลักสูตรของฉัน",
      },
      {
        label: "ตรวจความสอดคล้องโครงร่าง",
        prompt:
          "ช่วยวิเคราะห์ความสอดคล้องระหว่างหัวข้อวิทยานิพนธ์ แนวคิดหลัก และระเบียบวิธีวิจัยของฉัน พร้อมข้อเสนอแนะเพิ่มเติม",
      },
    ];
  }

  return [
    {
      label: "สรุปนักศึกษาที่ต้องติดตามด่วน",
      prompt:
        "ช่วยสรุปภาพรวมนักศึกษาในความดูแล โดยชี้ให้เห็นคนที่เสี่ยงล่าช้า (AT_RISK / NEEDS_ATTENTION) หรือไม่มีความเคลื่อนไหวนานเกิน 14 วัน",
    },
    {
      label: "เช็กตารางนัดหมายที่กำลังจะถึง",
      prompt:
        "ช่วยสรุปตารางนัดพบนักศึกษาที่กำลังจะมาถึง พร้อมสิ่งที่นักศึกษาต้องเตรียม (Next Action) ของแต่ละคน",
    },
    {
      label: "ช่วยร่างบันทึกการให้คำปรึกษา",
      prompt:
        "ช่วยเตรียมโครงร่างสำหรับจดบันทึกการให้คำปรึกษา (Meeting Note) และตัวอย่าง Next Action ที่กระชับชัดเจนให้ฉันคัดลอกไปใช้ได้",
    },
    {
      label: "ภาพรวม ป.โท vs ป.เอก",
      prompt:
        "ช่วยสรุปภาพรวมความคืบหน้าเฉลี่ยของนักศึกษาทั้งหมด แยกตามระดับ ป.โท และ ป.เอก พร้อมข้อสังเกตสำคัญ",
    },
  ];
}
