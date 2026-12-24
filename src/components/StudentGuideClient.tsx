"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Crown,
  FileEdit,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Moon,
  Printer,
  Sparkles,
  UserCog,
} from "lucide-react";
import type { SiteBranding } from "@/types/thesis";

interface GuideSection {
  step: string;
  title: string;
  icon: typeof UserCog;
  image?: string;
  caption?: string;
  bullets: string[];
  highlightCards?: {
    title: string;
    desc: string;
    tone: "violet" | "indigo" | "amber";
  }[];
}

function buildGuideSections(
  mentorThreshold: number,
  aiAgentEnabled: boolean,
  aiDailyLimit: number
): GuideSection[] {
  const aiQuotaText =
    aiDailyLimit > 0
      ? `ใช้งานได้สูงสุด ${aiDailyLimit} ครั้งต่อวัน (รีเซ็ตโควต้าอัตโนมัติเวลา 00:00 น. ทุกวัน)`
      : "ใช้งานได้ไม่จำกัดจำนวนครั้งต่อวัน";
  return [
    {
      step: "ขั้นตอนที่ 1",
      title: "การเข้าสู่ระบบ อัปโหลดรูปโปรไฟล์ โหมดกลางคืน และเคอร์เซอร์เมาส์",
      icon: UserCog,
      image: "/manual/01-login.png",
      caption: "ตัวอย่างหน้าเข้าสู่ระบบ (Login)",
      bullets: [
        "เปิดลิงก์เว็บไซต์ที่อาจารย์หรือผู้ดูแลระบบส่งให้ กรอก อีเมล และ รหัสผ่านเริ่มต้น ที่ได้รับ อ่านและติ๊กยืนยันรับทราบประกาศความเป็นส่วนตัว (PDPA) แล้วกดปุ่ม ยืนยันและเข้าสู่ระบบ",
        "แนะนำให้เปลี่ยนรหัสผ่านและอัปโหลดรูปโปรไฟล์หลังเข้าสู่ระบบครั้งแรก: คลิกที่ ชื่อของคุณ (▾) มุมขวาบน → เลือก 'ตั้งค่าบัญชี & เปลี่ยนรหัสผ่าน' → อัปโหลดรูป JPG/PNG/WebP (ระบบครอปจัตุรัสและย่อขนาดให้อัตโนมัติ รูปจะแสดงในห้องแชต หน้าหลัก รายชื่อผู้ใช้ออนไลน์ ทำเนียบ Mentor และแถบเมนูทันที)",
        "สลับโหมดกลางคืน (Dark Mode 🌙 / ☀️) และเลือกรูปแบบเคอร์เซอร์เมาส์ (ดินสอไม้คลาสสิก ✏️ / ปากกาหมึกซึม 🖋️ / เมาส์ปกติ) ได้จากเมนู ชื่อของคุณ (▾) มุมขวาบน ระบบจะจำค่าไว้ให้อัตโนมัติ (หน้าพิมพ์รายงาน PDF จะคงพื้นกระดาษสีขาวเสมอ)",
        "หากลืมรหัสผ่าน สามารถแจ้งผู้ดูแลหลักสูตรเพื่อช่วยรีเซ็ตรหัสผ่านให้ได้ตลอดเวลา",
      ],
    },
    {
      step: "ขั้นตอนที่ 2",
      title: "การใช้งานหน้าหลัก: การ์ด 'วิทยานิพนธ์ของฉัน' และปุ่มค้นหาภาพรวม",
      icon: Sparkles,
      image: "/manual/02-dashboard-spotlight.png",
      caption:
        "ตัวอย่างหน้าหลักนักศึกษา: แยกการ์ด 'วิทยานิพนธ์ของฉัน' เด่นชัดไว้ด้านบนสุด",
      bullets: [
        "การ์ดกรอบสีน้ำเงินด้านบนสุด 'วิทยานิพนธ์ของฉัน (My Thesis)' คือข้อมูลของคุณเองทั้งหมด เพื่อป้องกันไม่ให้สับสนกับงานของเพื่อน (ระบบแยกข้อมูลนักศึกษา ป.โท และ ป.เอก ออกจากกันอย่างอิสระ)",
        "แสดงรายชื่ออาจารย์ที่ปรึกษาหลักและอาจารย์ที่ปรึกษาร่วมครบทุกท่าน พร้อมวันนัดพบครั้งถัดไป (In-Class หรือ Online), จำนวนครั้งที่เข้าพบอาจารย์แล้ว และปุ่ม '+ Google Calendar' / 'เข้าห้องประชุม Online'",
        "อ่านกรอบสีเหลือง 'สิ่งที่ฉันต้องเตรียมในครั้งต่อไป (My Next Action)' ทุกครั้งก่อนถึงวันนัดพบอาจารย์",
        "กดปุ่ม '🔍 ค้นหา' ด้านบน (หรือคีย์ลัด Ctrl + K) เพื่อค้นหาหัวข้อวิจัย บันทึกรายบท ข่าวสาร ข้อเสนอแนะ หรือชื่ออาจารย์ได้จากทุกหน้าทันที",
        "ด้านล่างมีแถบสรุป สถิติการเข้าใช้งานสะสม (Top 3), แถบ 'ผู้นำความคืบหน้า & แบบอย่างที่แนะนำ' และบอร์ด 'เพื่อนร่วมกลุ่มวิจัย' ในระดับหลักสูตรเดียวกัน",
      ],
    },
    {
      step: "ขั้นตอนที่ 3",
      title:
        "บันทึกข้อความ & เพิ่มลิงก์เอกสารหลายรอบ Revise ประจำแต่ละบท (บทที่ 1–5) 🔒",
      icon: FileEdit,
      image: "/manual/02-dashboard-spotlight.png",
      caption:
        "คลิกที่กล่องบทที่ 1 ถึง บทที่ 5 เพื่อจดบันทึกความคืบหน้าและเพิ่มลิงก์เอกสารแยกตามรอบ Revise พร้อมตั้งค่าส่วนตัวทีละลิงก์",
      bullets: [
        "ในส่วน 'ความคืบหน้ารายบท (บทที่ 1–5)' ทั้งบนหน้าหลัก, เมนู 'งานของฉัน' และหน้ารายละเอียด คุณสามารถคลิกเข้าไปที่แต่ละบทเพื่อพิมพ์บันทึกความคืบหน้าและกด '+ เพิ่มลิงก์รอบ Revise ใหม่' เพื่อแนบลิงก์เอกสารหลายฉบับต่อบท (เช่น Draft 1 → Revise 1 → Final สูงสุด 20 ลิงก์ต่อบท) เพื่อติดตามพัฒนาการการแก้ไขของแต่ละบทได้อย่างชัดเจน",
        "ตั้งค่าความเป็นส่วนตัวแยกทีละลิงก์ได้ 3 ระดับ: (1) 🔒 ส่วนตัว (เฉพาะฉัน) — ค่าเริ่มต้น เห็นเฉพาะตัวคุณคนเดียว แม้แต่อาจารย์และเพื่อนก็ไม่เห็น, (2) 👥 ฉันและอาจารย์ — แชร์ให้อาจารย์ที่ปรึกษาเปิดอ่านได้, (3) 🌐 แชร์เพื่อนในกลุ่มด้วย — เพื่อนในระดับหลักสูตรเดียวกันเปิดดูได้ พร้อมจัดเรียงลำดับและแสดงวันที่เพิ่มแต่ละรอบอัตโนมัติ",
        "บันทึกแต่ละบทและทุกลิงก์ที่เปิดสิทธิ์ไว้จะถูกนำไปแสดงเรียงตามรอบ Revise ในไฟล์ PDF สรุปก่อนเข้าพบอาจารย์ให้อัตโนมัติ (ตัวเลข % ความคืบหน้าจะอัปเดตโดยอาจารย์ที่ปรึกษา)",
      ],
    },
    {
      step: "ขั้นตอนที่ 4",
      title: "การแก้ไขโปรไฟล์ ลิงก์ร่างเอกสารหลัก และนโยบายความเป็นส่วนตัว",
      icon: Lock,
      image: "/manual/03-my-thesis-privacy.png",
      caption:
        "ตัวอย่างหน้า 'งานของฉัน' พร้อมช่องแนบลิงก์เอกสารหลักและสวิตช์ป้องกันการคัดลอกผลงาน",
      bullets: [
        "กดเมนู 'งานของฉัน' บนแถบด้านบน เพื่ออัปเดตชื่อหัวข้อวิจัย, สรุปไอเดีย, ระเบียบวิธีวิจัย และบันทึกความคืบหน้าส่วนตัว (Student Notes)",
        "แนบลิงก์ร่างงานหลักได้ 3 ช่อง: ร่างเล่มวิทยานิพนธ์ (Google Docs / Overleaf), สไลด์นำเสนอ, และโค้ด/ข้อมูลวิจัย (GitHub / Drive) เพื่อให้อาจารย์เปิดตรวจได้ทันที",
        "ความเป็นส่วนตัวป้องกันการคัดลอกผลงาน: ค่าเริ่มต้นของลิงก์เอกสารหลักจะเป็น 'ส่วนตัว (เฉพาะคุณและอาจารย์)' เพื่อนนักศึกษาคนอื่นจะไม่เห็นลิงก์ของคุณ หากต้องการเปิดแชร์ให้เพื่อนเห็นสามารถติ๊กเปิดได้เอง (ขึ้นอยู่กับนโยบายของกลุ่ม)",
        "หมายเหตุ: เปอร์เซ็นต์ความคืบหน้าบทที่ 1–5 และเกณฑ์สำเร็จการศึกษา (Milestones) จะอัปเดตโดยอาจารย์ที่ปรึกษาหลักหรืออาจารย์ที่ปรึกษาร่วมที่ดูแลคุณเท่านั้น",
      ],
    },
    {
      step: "ขั้นตอนที่ 5",
      title: "การดูประวัติการเข้าพบอาจารย์ ตอบกลับ และแก้ไขข้อความของตนเอง",
      icon: MessageSquare,
      image: "/manual/04-student-detail-reply.png",
      caption:
        "ตัวอย่างหน้ารายละเอียดวิทยานิพนธ์ ประวัติการเข้าพบอาจารย์ และช่องตอบกลับข้อเสนอแนะ",
      bullets: [
        "คลิกปุ่ม 'ดูรายละเอียด & ตอบข้อเสนอแนะ' จากการ์ดของคุณ เพื่อดูความคืบหน้าแบบละเอียด ประวัติการเข้าพบอาจารย์ (ครั้งที่ 1, 2, 3... แยก In-Class / Online) และข้อเสนอแนะจากอาจารย์ที่ปรึกษาหลัก/ที่ปรึกษาร่วมทุกท่าน",
        "เมื่อแก้ไขงานตามคำแนะนำของอาจารย์เสร็จแล้ว กดปุ่ม 'ตอบกลับข้อเสนอแนะอาจารย์' ใต้ข้อความนั้นเพื่อแจ้งอาจารย์ (เช่น 'ปรับแก้ตารางที่ 4.3 เรียบร้อยแล้วครับ')",
        "หากพิมพ์คำตอบกลับผิด สามารถกดปุ่ม 'แก้ไข' บนข้อความตอบกลับของตนเองเพื่อแก้ไขเนื้อหาได้ทันที",
        "สังเกตจุดสีแดงบน กระดิ่งแจ้งเตือน 🔔 มุมขวาบน เพื่อดูเมื่ออาจารย์ส่งแชต ข้อเสนอแนะ ข่าวสาร วันนัดใหม่ หรือกิจกรรมในระบบ Mentor",
      ],
    },
    {
      step: "ขั้นตอนที่ 6",
      title: "ห้องแชตสนทนา Online / Offline กับอาจารย์ และแนบลิงก์เอกสาร 💬",
      icon: MessageCircle,
      image: "/manual/04-student-detail-reply.png",
      caption:
        "กดปุ่ม 'แชตสนทนา' มุมขวาล่างของทุกหน้าเพื่อเปิดห้องสนทนากับอาจารย์ที่ต้องการ",
      bullets: [
        "กดปุ่มสีน้ำเงิน 'แชตสนทนา' ที่ลอยอยู่มุมขวาล่างของหน้าจอ (หรือปุ่ม 'แชตกับอาจารย์' ในการ์ดของคุณ) เพื่อเปิดหน้าห้องแชต",
        "เลือกรายชื่ออาจารย์ที่ปรึกษาหลัก อาจารย์ที่ปรึกษาร่วม หรืออาจารย์ที่ต้องการปรึกษาจากฝั่งซ้าย ระบบจะแสดงสถานะ 'กำลังออนไลน์' หรือ 'ออฟไลน์' พร้อมเวลาใช้งานล่าสุด",
        "สามารถสนทนาสดเมื่ออาจารย์ออนไลน์ หรือฝากข้อความไว้เมื่ออาจารย์ออฟไลน์ได้ตลอดเวลา พร้อมสถานะ 'ส่งแล้ว / อ่านแล้ว'",
        "หากต้องการส่งเอกสารในแชต กดปุ่ม 'แนบลิงก์เอกสาร' แล้ววาง URL (เช่น Google Drive / Google Docs / Overleaf / GitHub) เท่านั้นเพื่อประหยัดพื้นที่ระบบ (ระบบจะลบประวัติแชตที่เก่ากว่าจำนวนวันที่อาจารย์กำหนดอัตโนมัติ)",
      ],
    },
    {
      step: "ขั้นตอนที่ 7",
      title: "ผู้ช่วยวิจัยอัจฉริยะ (Thesis AI Assistant) ในห้องแชต 🤖",
      icon: Bot,
      bullets: [
        `เปิดหน้าห้องแชต (/chat) แล้วคลิกที่รายชื่อ 'Thesis AI Assistant' ที่ปักหมุดไว้ด้านบนสุดของรายชื่อฝั่งซ้าย (${aiAgentEnabled ? "เปิดใช้งานอยู่ในระบบ" : "ขึ้นอยู่กับการเปิดใช้งานโดยผู้ดูแลระบบ"})`,
        "ผู้ช่วย AI สามารถอ่านข้อมูลวิทยานิพนธ์ของตัวคุณเอง (หัวข้อ ไอเดีย ระเบียบวิธีวิจัย ความคืบหน้าบทที่ 1–5 เกณฑ์จบ บันทึกพบอาจารย์ คอมเมนต์ล่าสุด ประกาศหลักสูตร และกระทู้ Mentor ในระดับหลักสูตรเดียวกัน) เพื่อช่วยวางแผนงานรายสัปดาห์และเตรียมตัวก่อนพบอาจารย์ได้ทันที",
        "เลือกกดปุ่ม 'คำถามด่วน (Quick Prompts)' เพื่อเริ่มใช้งานได้ใน 1 คลิก เช่น สรุปแผนงานสัปดาห์นี้, เตรียมประเด็นก่อนพบอาจารย์, เช็กเกณฑ์จบและประกาศล่าสุด หรือตรวจความสอดคล้องของโครงร่างวิจัย",
        `มีปุ่ม 'คัดลอก' ใต้ทุกคำตอบของ AI เพื่อนำข้อความที่ช่วยร่างไปใช้งานต่อได้สะดวก และมีปุ่ม 'ล้างประวัติคุย' เมื่อต้องการเริ่มบทสนทนาใหม่ (${aiQuotaText})`,
        "ปลอดภัยและเคารพความเป็นส่วนตัว: ผู้ช่วย AI ทำงานในโหมดอ่านอย่างเดียว (ไม่สามารถแก้ไขข้อมูลในระบบแทนคุณได้) และจะไม่เข้าถึงข้อมูลส่วนตัวของเพื่อนคนอื่น ทั้งนี้ควรตรวจสอบข้อมูลสำคัญกับอาจารย์ที่ปรึกษาหรือประกาศทางการของหลักสูตรอีกครั้งเสมอ",
      ],
      highlightCards: [
        {
          title: "📋 วางแผนวิจัย & เตรียมพบอาจารย์",
          desc: "สรุปความคืบหน้า บทที่ค้าง และประเด็นคำถามสำคัญก่อนเข้าพบอาจารย์ที่ปรึกษา",
          tone: "violet",
        },
        {
          title: "🎓 เช็กเกณฑ์จบ & ประกาศหลักสูตร",
          desc: "ตรวจสอบเกณฑ์สำเร็จการศึกษาที่เหลือ พร้อมค้นหาแบบฟอร์มและประกาศล่าสุด",
          tone: "indigo",
        },
        {
          title: "🔒 ปลอดภัย & คัดลอกง่ายใน 1 คลิก",
          desc: "ดึงข้อมูลตามสิทธิ์ของคุณเท่านั้น โหมดอ่านอย่างเดียว และคัดลอกคำตอบไปใช้ได้ทันที",
          tone: "amber",
        },
      ],
    },
    {
      step: "ขั้นตอนที่ 8",
      title: `ระบบพี่เลี้ยงวิจัย (Mentor) และรางวัล The Best Mentor 🏆`,
      icon: Award,
      bullets: [
        `เกณฑ์เครื่องหมาย 🎓 Mentor: นักศึกษาที่มีความคืบหน้าเฉลี่ยรวมตั้งแต่ ${mentorThreshold}% ขึ้นไป (ตามเกณฑ์ที่ผู้ดูแลระบบกำหนด) จะได้รับเครื่องหมาย 'Mentor' อัตโนมัติ แสดงบนหน้าหลัก หน้ารายละเอียด และทำเนียบ Mentor`,
        `ช่องทางขอคำแนะนำการวิจัย (สำหรับนักศึกษาที่ความคืบหน้าน้อยกว่า ${mentorThreshold}%): เข้าผ่านปุ่ม '🔍 ค้นหา (Ctrl+K)', เมนู ชื่อของคุณ (▾) → 'พี่เลี้ยงวิจัย (Mentor)' หรือกดปุ่ม 'ขอคำแนะนำ' บนการ์ดของเพื่อนที่เป็น Mentor เพื่อตั้งคำถามตามบทที่ 1–5 (เลือกส่งถึง Mentor คนใดคนหนึ่งโดยตรง หรือเปิดให้ Mentor ทุกคนในระดับหลักสูตรเดียวกันช่วยตอบก็ได้)`,
        "การให้คำแนะนำและรับรางวัล 🏆 The Best Mentor: เมื่อ Mentor เข้ามาตอบคำแนะนำ ผู้ตั้งคำถามสามารถกดปุ่ม '⭐ เลือกเป็นประโยชน์สูงสุด' ให้คำตอบที่ช่วยได้จริงที่สุด Mentor ที่มีจำนวนคำตอบที่เป็นประโยชน์สูงสุดมากที่สุดในระดับหลักสูตร (แยก ป.โท / ป.เอก) จะได้รับมงกุฎ 'The Best Mentor' อัตโนมัติ",
        "ระบบจะแจ้งเตือนผ่านกระดิ่ง 🔔 เมื่อมีคำถามใหม่ถึง Mentor, เมื่อ Mentor ตอบกลับคำถามของคุณ และเมื่อคำแนะนำของคุณได้รับเลือกเป็นประโยชน์สูงสุด",
      ],
      highlightCards: [
        {
          title: `🎓 ผ่านเกณฑ์ ≥ ${mentorThreshold}% → ได้ป้าย Mentor`,
          desc: "ช่วยตอบคำแนะนำให้เพื่อนที่กำลังเริ่มต้นในระดับหลักสูตรเดียวกัน",
          tone: "violet",
        },
        {
          title: `💡 ความคืบหน้า < ${mentorThreshold}% → ขอคำแนะนำได้`,
          desc: "เปิดคำถามในเมนู Mentor ระบุบทที่ติดขัดและเลือก Mentor ที่ต้องการปรึกษา",
          tone: "indigo",
        },
        {
          title: "🏆 คำตอบยอดเยี่ยมสูงสุด → The Best Mentor",
          desc: "ผู้ตั้งคำถามกดเลือกคำตอบที่เป็นประโยชน์สูงสุด เพื่อยกย่อง Mentor ยอดเยี่ยมประจำกลุ่ม",
          tone: "amber",
        },
      ],
    },
    {
      step: "ขั้นตอนที่ 9",
      title: "การพิมพ์ / บันทึกไฟล์ PDF สรุปภาพรวมก่อนเข้าพบอาจารย์",
      icon: Printer,
      image: "/manual/05-pdf-report.png",
      caption:
        "ตัวอย่างแบบสรุปความคืบหน้าวิทยานิพนธ์ (PDF) พร้อมช่องจดบันทึกขณะเข้าพบอาจารย์",
      bullets: [
        "ก่อนเข้าพบอาจารย์ กดปุ่ม 'PDF สรุปของฉัน' บนหน้าหลัก หรือปุ่ม 'พิมพ์ / บันทึก PDF สรุปก่อนเข้าพบอาจารย์' ในหน้า 'งานของฉัน'",
        "ระบบจะจัดหน้าเอกสาร A4 พื้นขาวคมชัด (แม้กำลังเปิดโหมดกลางคืนอยู่) สรุปหัวข้อวิจัย รายชื่ออาจารย์ที่ปรึกษาหลัก/ร่วมทุกท่าน ความคืบหน้าบทที่ 1–5 (รวมบันทึกข้อความและลิงก์เอกสารประจำบท) เกณฑ์จบ ประวัติเข้าพบอาจารย์ วันนัดหมาย สิ่งที่ต้องเตรียม และข้อเสนอแนะล่าสุดให้ครบในชุดเดียว",
        "สามารถติ๊กเลือก 'รวมช่องจดบันทึกขณะเข้าพบอาจารย์' เพื่อพิมพ์ออกมาจดคำแนะนำในห้องประชุม หรือกดบันทึกเป็นไฟล์ PDF เก็บไว้ใน iPad/แท็บเล็ตได้ทันที",
      ],
    },
    {
      step: "ขั้นตอนที่ 10",
      title: "ติดตามข่าวสาร ลิงก์แบบฟอร์ม และประเมินระบบ / แจ้งปัญหาวิจัย",
      icon: Megaphone,
      image: "/manual/06-announcements.png",
      caption:
        "ตัวอย่างหน้า 'ข่าวสาร & ลิงก์' ศูนย์รวมแบบฟอร์ม เอกสาร Template และกำหนดการสำคัญ",
      bullets: [
        "แถบ Announcement Bar ด้านบนใต้เมนูจะแสดงข้อความคำให้กำลังใจนักวิจัยหรือประกาศด่วนสำคัญแบบตัวหนังสือวิ่ง (วางเมาส์เพื่อหยุดอ่านชั่วคราว หรือกดปุ่ม × ซ่อนเฉพาะรอบการใช้งาน และจะกลับมาแสดงอีกครั้งเมื่อเข้าสู่ระบบรอบใหม่)",
        "กดเมนู 'ข่าวสาร & ลิงก์' บนแถบด้านบน เพื่อดาวน์โหลดแบบฟอร์ม Template วิทยานิพนธ์ กำหนดการสอบ และลิงก์เครื่องมือสำคัญที่อาจารย์ปักหมุดไว้ (แยกตามหลักสูตร ป.โท / ป.เอก และประกาศรวม)",
        "กดเมนู 'ห้องสมุดวิจัย' (/library) เพื่อเก็บลิงก์บทความวิจัย Paper, Dataset หรือเอกสารอ้างอิงไว้ในห้องสมุดส่วนตัว พร้อมเลือกติ๊กเปิดแชร์เฉพาะลิงก์ที่ต้องการให้เพื่อน ป.โท และ/หรือ ป.เอก เพื่อแสดงในห้องสมุดส่วนกลางและหน้าหลักทันที",
        "หากพบอุปสรรคในการทำวิจัยหรืออยากประเมินความพึงพอใจระบบ (1–5 ดาว) กดที่ ชื่อของคุณ (▾) มุมขวาบน → เลือก 'ประเมินระบบ & แจ้งปัญหาวิจัย' เพื่อส่งตรงถึงผู้ดูแลหลักสูตรแบบเป็นความลับ (เลือกโหมดไม่ระบุตัวตน Anonymous ได้)",
      ],
    },
  ];
}

export default function StudentGuideClient({
  branding,
}: {
  branding: SiteBranding;
}) {
  const mentorThreshold = branding.mentorThresholdPercent ?? 50;
  const aiAgentEnabled = branding.aiAgentEnabled ?? true;
  const aiDailyLimit = branding.aiAgentDailyLimit ?? 30;
  const sections = buildGuideSections(
    mentorThreshold,
    aiAgentEnabled,
    aiDailyLimit
  );

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าภาพรวมกลุ่มวิจัย
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Printer className="h-4 w-4" />
          พิมพ์ / บันทึกคู่มือเป็น PDF แจกนักศึกษา
        </button>
      </div>

      {/* Cover Header */}
      <header className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-indigo-800 p-6 sm:p-8 text-white shadow-sm print:bg-white print:text-slate-900 print:border-2 print:border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-200 print:text-indigo-700">
          <BookOpen className="h-4 w-4" />
          Student User Guide · {branding.siteName}
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
          คู่มือการใช้งานระบบติดตามความคืบหน้าวิทยานิพนธ์ (ฉบับนักศึกษา)
        </h1>
        <p className="mt-2 text-sm text-indigo-100 print:text-slate-600 max-w-2xl">
          แนะนำวิธีใช้งานทีละขั้นตอนอย่างเข้าใจง่าย ตั้งแต่การเข้าสู่ระบบ โหมดกลางคืน การจดบันทึกและวางลิงก์เอกสารส่วนตัวประจำแต่ละบท ห้องแชตกับอาจารย์และผู้ช่วยวิจัย AI ระบบพี่เลี้ยงวิจัย Mentor ไปจนถึงการออกใบสรุป PDF เตรียมเข้าพบอาจารย์
        </p>
      </header>

      {/* Quick Checklist Summary */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-2.5">
        <h2 className="text-sm sm:text-base font-bold text-emerald-950">
          สิ่งที่นักศึกษาควรทำเป็นประจำก่อนเข้าพบอาจารย์ (3 ขั้นตอนสั้นๆ)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm text-emerald-900">
          <div className="flex items-start gap-2 rounded-xl bg-white border border-emerald-200/80 p-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>1. อัปเดตบันทึกรายบท & ลิงก์ร่างงาน</strong> ในหน้า
              &ldquo;งานของฉัน&rdquo; ก่อนวันนัดอย่างน้อย 1 วัน
            </span>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-white border border-emerald-200/80 p-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>2. ตอบกลับข้อเสนอแนะเดิม</strong>{" "}
              ของอาจารย์เมื่อแก้ไขงานตามคำแนะนำเสร็จแล้ว
            </span>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-white border border-emerald-200/80 p-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>3. กดพิมพ์ / บันทึก PDF สรุปของฉัน</strong>{" "}
              เพื่อนำติดตัวหรือเปิดดูระหว่างเข้าพบอาจารย์
            </span>
          </div>
        </div>
      </section>

      {/* Quick Feature Highlights Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 flex items-start gap-2.5">
          <Lock className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-amber-950">ลิงก์ส่วนตัวแยกบท 1–5</p>
            <p className="text-slate-600 mt-0.5">
              ตั้งค่าส่วนตัว (เฉพาะฉัน) หรือเปิดแชร์เฉพาะอาจารย์ / กลุ่มได้ทีละบท
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 flex items-start gap-2.5">
          <Bot className="h-4 w-4 text-indigo-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-indigo-950">Thesis AI Assistant</p>
            <p className="text-slate-600 mt-0.5">
              ผู้ช่วยวิจัย AI ปักหมุดในห้องแชต ช่วยวางแผนงานและเตรียมตัวก่อนพบอาจารย์ 24 ชม.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 flex items-start gap-2.5">
          <Crown className="h-4 w-4 text-violet-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-violet-950">
              Mentor & The Best Mentor
            </p>
            <p className="text-slate-600 mt-0.5">
              ก้าวหน้า ≥ {mentorThreshold}% เป็นพี่เลี้ยงวิจัย ช่วยเพื่อนลุ้นรางวัลยอดเยี่ยม
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-2.5">
          <Moon className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-slate-900">รองรับโหมดกลางคืน (Dark Mode)</p>
            <p className="text-slate-600 mt-0.5">
              กดไอคอน 🌙 / ☀️ มุมขวาบนได้ทุกหน้าเพื่อถนอมสายตาเวลาทำวิจัยดึก
            </p>
          </div>
        </div>
      </section>

      {/* Step-by-Step Illustrated Sections */}
      <div className="space-y-6">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <section
              key={sec.step}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-4 break-inside-avoid"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    {sec.step}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {sec.title}
                  </h2>
                </div>
              </div>

              <ul className="space-y-2 text-sm text-slate-700 pl-1">
                {sec.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2 leading-relaxed">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              {sec.highlightCards && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {sec.highlightCards.map((card, i) => (
                    <div
                      key={i}
                      className={`rounded-xl border p-3.5 space-y-1 text-xs ${
                        card.tone === "amber"
                          ? "border-amber-200 bg-amber-50/60"
                          : card.tone === "violet"
                          ? "border-violet-200 bg-violet-50/60"
                          : "border-indigo-200 bg-indigo-50/60"
                      }`}
                    >
                      <p className="font-bold text-slate-900">{card.title}</p>
                      <p className="text-slate-600 leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {sec.image && sec.caption && (
                <figure className="pt-2">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sec.image}
                      alt={sec.caption}
                      className="w-full h-auto block"
                    />
                  </div>
                  <figcaption className="mt-2 text-center text-xs text-slate-500">
                    ภาพประกอบ: {sec.caption}
                  </figcaption>
                </figure>
              )}
            </section>
          );
        })}
      </div>

      {/* Footer Tip */}
      <footer className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500 space-y-1">
        <p className="font-semibold text-slate-700">
          {branding.siteName} — {branding.siteSubtitle}
        </p>
        <p>{branding.contactNote}</p>
      </footer>
    </div>
  );
}
