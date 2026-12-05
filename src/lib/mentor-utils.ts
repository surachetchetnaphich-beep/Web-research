export const MENTOR_CHAPTER_OPTIONS = [
  { key: "GENERAL", label: "ภาพรวม / หัวข้อวิจัยทั่วไป" },
  { key: "chapter1", label: "บทที่ 1 บทนำ" },
  { key: "chapter2", label: "บทที่ 2 เอกสารและงานวิจัยที่เกี่ยวข้อง" },
  { key: "chapter3", label: "บทที่ 3 วิธีดำเนินการวิจัย" },
  { key: "chapter4", label: "บทที่ 4 ผลการวิจัยและการอภิปรายผล" },
  { key: "chapter5", label: "บทที่ 5 สรุปผลและข้อเสนอแนะ" },
] as const;

export function getMentorChapterLabel(key?: string | null): string {
  const found = MENTOR_CHAPTER_OPTIONS.find((item) => item.key === key);
  return found ? found.label : "ภาพรวม / หัวข้อวิจัยทั่วไป";
}

export function isValidMentorChapter(key?: string | null): boolean {
  return MENTOR_CHAPTER_OPTIONS.some((item) => item.key === key);
}
