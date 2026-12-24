"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  FileEdit,
  GraduationCap,
  Library,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Moon,
  Printer,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserCog,
} from "lucide-react";
import type { SiteBranding, UserRole } from "@/types/thesis";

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

function buildStudentGuideSections(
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
      title: "การเข้าสู่ระบบ ยืนยัน PDPA รูปโปรไฟล์ โหมดกลางคืน และเคอร์เซอร์เมาส์",
      icon: UserCog,
      image: "/manual/01-login.png",
      caption: "ตัวอย่างหน้าเข้าสู่ระบบ (Login)",
      bullets: [
        "เปิดลิงก์เว็บไซต์ที่อาจารย์หรือผู้ดูแลระบบส่งให้ กรอก อีเมล และ รหัสผ่านเริ่มต้น ที่ได้รับ อ่านและติ๊กยืนยันรับทราบประกาศความเป็นส่วนตัว (PDPA) แล้วกดปุ่ม ยืนยันและเข้าสู่ระบบ (เปิดอ่านนโยบายฉบับเต็มได้ที่ /privacy)",
        "แนะนำให้เปลี่ยนรหัสผ่านและอัปโหลดรูปโปรไฟล์หลังเข้าสู่ระบบครั้งแรก: คลิกที่ ชื่อของคุณ (▾) มุมขวาบน → เลือก 'ตั้งค่าบัญชี & เปลี่ยนรหัสผ่าน' → อัปโหลดรูป JPG/PNG/WebP (ระบบครอปจัตุรัสและย่อขนาดให้อัตโนมัติ)",
        "สลับโหมดกลางคืน (Dark Mode 🌙 / ☀️) และเลือกรูปแบบเคอร์เซอร์เมาส์ (ดินสอไม้คลาสสิก ✏️ / ปากกาหมึกซึม 🖋️ / เมาส์ปกติ) ได้จากเมนู ชื่อของคุณ (▾) มุมขวาบน (หน้าพิมพ์รายงาน PDF จะคงพื้นกระดาษสีขาวเสมอ)",
        "หากลืมรหัสผ่าน สามารถแจ้งผู้ดูแลหลักสูตรเพื่อช่วยรีเซ็ตรหัสผ่านให้ได้ตลอดเวลา",
      ],
    },
    {
      step: "ขั้นตอนที่ 2",
      title: "หน้าหลัก 'วิทยานิพนธ์ของฉัน', Checklist แก้ไขค้างส่ง และปุ่มค้นหา Ctrl+K",
      icon: Sparkles,
      image: "/manual/02-dashboard-spotlight.png",
      caption:
        "ตัวอย่างหน้าหลักนักศึกษา: แยกการ์ด 'วิทยานิพนธ์ของฉัน' เด่นชัดไว้ด้านบนสุด",
      bullets: [
        "การ์ดกรอบสีน้ำเงินด้านบนสุด 'วิทยานิพนธ์ของฉัน (My Thesis)' แสดงข้อมูลของคุณเองทั้งหมด แยกจากข้อมูลเพื่อน (ระบบแยกข้อมูลนักศึกษา ป.โท และ ป.เอก ออกจากกันอย่างอิสระ)",
        "แสดงรายชื่ออาจารย์ที่ปรึกษาหลักและร่วมทุกท่าน, วันนัดพบครั้งถัดไปพร้อมปุ่ม '+ Google Calendar', กรอบ 'สิ่งที่ฉันต้องเตรียมในครั้งต่อไป (Next Action)' และกล่อง 'Checklist รายการแก้ไขค้างส่ง' ที่กดส่งตรวจได้ทันที",
        "กดปุ่ม '🔍 ค้นหา' ด้านบน (หรือคีย์ลัด Ctrl + K) เพื่อค้นหาหัวข้อวิจัย บันทึกรายบท ห้องสมุดวิจัย ข่าวสาร ข้อเสนอแนะ หรือชื่ออาจารย์ได้จากทุกหน้าทันที",
        "ด้านล่างมีแถบ สถิติการเข้าใช้งานสะสม, ข่าวสารประชาสัมพันธ์, ห้องสมุดวิจัยส่วนกลาง และบอร์ด 'เพื่อนร่วมกลุ่มวิจัย' ในระดับหลักสูตรเดียวกัน",
      ],
    },
    {
      step: "ขั้นตอนที่ 3",
      title:
        "บันทึกข้อความ & เพิ่มลิงก์เอกสารหลายรอบ Revise ประจำแต่ละบท (บทที่ 1–5) 🔒",
      icon: FileEdit,
      image: "/manual/02-dashboard-spotlight.png",
      caption:
        "คลิกที่กล่องบทที่ 1 ถึง บทที่ 5 เพื่อจดบันทึกความคืบหน้าและเพิ่มลิงก์เอกสารแยกตามรอบ Revise",
      bullets: [
        "คลิกเข้าไปที่แต่ละบท (บทที่ 1–5) เพื่อพิมพ์บันทึกความคืบหน้าและกด '+ เพิ่มลิงก์รอบ Revise ใหม่' แนบลิงก์เอกสารหลายฉบับต่อบท (เช่น Draft 1 → Revise 1 → Final สูงสุด 20 ลิงก์ต่อบท) เพื่อติดตามพัฒนาการการแก้ไขของแต่ละบทอย่างชัดเจน",
        "ตั้งค่าความเป็นส่วนตัวแยกทีละลิงก์ได้ 3 ระดับ: (1) 🔒 ส่วนตัว (เฉพาะฉัน) — ค่าเริ่มต้น เห็นเฉพาะคุณคนเดียว, (2) 👥 ฉันและอาจารย์ — แชร์ให้อาจารย์ที่ปรึกษาเปิดอ่านได้, (3) 🌐 แชร์เพื่อนในกลุ่มด้วย — เพื่อนในระดับหลักสูตรเดียวกันเปิดดูได้ พร้อมจัดเรียงลำดับและแสดงวันที่เพิ่มแต่ละรอบอัตโนมัติ",
        "บันทึกแต่ละบทและทุกลิงก์ที่เปิดสิทธิ์ไว้จะแสดงเรียงตามรอบ Revise ในไฟล์ PDF สรุปก่อนเข้าพบอาจารย์ให้อัตโนมัติ",
      ],
    },
    {
      step: "ขั้นตอนที่ 4",
      title: "Checklist รายการแก้ไขค้างส่ง (Revision Action Items) & ตอบกลับอาจารย์",
      icon: ClipboardCheck,
      image: "/manual/04-student-detail-reply.png",
      caption:
        "ติดตามรายการแก้ไขค้างส่ง ประวัติการเข้าพบอาจารย์ และตอบกลับข้อเสนอแนะในหน้ารายละเอียด",
      bullets: [
        "ในกล่อง 'Checklist รายการแก้ไขค้างส่ง' (บนหน้าหลักและหน้า /students/[id]) เมื่ออาจารย์เพิ่มรายการที่ต้องแก้ (หรือคุณเพิ่มรายการเตือนตัวเอง) คุณสามารถกดปุ่ม 'แก้เสร็จแล้ว (ส่งตรวจ)' เมื่อแก้ไขเสร็จ เพื่อแจ้งเตือนให้อาจารย์เข้ามาตรวจสอบผ่านกระดิ่ง 🔔",
        "เมื่ออาจารย์ตรวจเรียบร้อยและกด 'ตรวจรับรอง ✓' รายการนั้นจะเปลี่ยนสถานะเป็นสีเขียวพร้อมชื่อผู้รับรอง และแจ้งเตือนกลับที่กระดิ่ง 🔔 ของคุณทันที",
        "ในหน้ารายละเอียดยังสามารถกด 'ตอบกลับข้อเสนอแนะอาจารย์' ใต้คอมเมนต์เพื่อรายงานความคืบหน้า และกดแก้ไขข้อความตอบกลับของตนเองได้ทุกเมื่อ",
      ],
    },
    {
      step: "ขั้นตอนที่ 5",
      title: "ห้องสมุดงานวิจัยส่วนตัว & ส่วนกลาง (/library) 📚",
      icon: Library,
      bullets: [
        "กดเมนู 'ห้องสมุดวิจัย' (/library) ด้านบน เพื่อเก็บรวบรวมลิงก์บทความวิจัย (Paper), วิทยานิพนธ์อ้างอิง, ชุดข้อมูล/โค้ด, เครื่องมือ หรือตำรา พร้อมบันทึกผู้แต่ง-ปี แท็ก และโน้ตสรุปย่อไว้เป็นคลังส่วนตัว",
        "เลือกเปิดแชร์เฉพาะลิงก์ที่ต้องการให้ทุกคนได้: ค่าเริ่มต้นทุกใบเป็น '🔒 ส่วนตัว (เฉพาะฉัน)' หากต้องการแบ่งปันให้ติ๊ก '☑ แชร์เข้าส่วนกลาง' แล้วติ๊กเลือกกลุ่มเป้าหมาย '☑ ป.โท' และ/หรือ '☑ ป.เอก' ข้อมูลจะแสดงในห้องสมุดส่วนกลางและหน้าหลักทันที",
        "สามารถค้นหาเอกสารที่เพื่อนหรืออาจารย์แบ่งปันในแท็บ 'ห้องสมุดวิจัยส่วนกลาง' แล้วกดปุ่ม 'เก็บเข้าห้องสมุดฉัน' ใน 1 คลิก และกดปุ่ม '✨ ให้ AI แนะนำ Paper จากห้องสมุด' เพื่อช่วยจับคู่ Paper ที่ตรงกับบทที่กำลังเขียนได้",
      ],
      highlightCards: [
        {
          title: "🔒 คลังงานวิจัยส่วนตัว",
          desc: "เก็บลิงก์ Paper, Dataset และโน้ตสรุปย่อส่วนตัว ค้นหาได้จาก Ctrl+K",
          tone: "amber",
        },
        {
          title: "🌐 แชร์เลือกกลุ่ม ป.โท / ป.เอก",
          desc: "ติ๊กเปิดแชร์เฉพาะรายการที่ต้องการ เพื่อแสดงในส่วนกลางของระบบทันที",
          tone: "indigo",
        },
        {
          title: "✨ ให้ AI จับคู่ Paper",
          desc: "กดปุ่มแนะนำ Paper ให้ AI เทียบหัวข้อวิจัยของคุณกับคลังเอกสารในห้องสมุด",
          tone: "violet",
        },
      ],
    },
    {
      step: "ขั้นตอนที่ 6",
      title: "การแก้ไขโปรไฟล์ ลิงก์ร่างเอกสารหลัก และนโยบายความเป็นส่วนตัว",
      icon: Lock,
      image: "/manual/03-my-thesis-privacy.png",
      caption:
        "ตัวอย่างหน้า 'งานของฉัน' พร้อมช่องแนบลิงก์เอกสารหลักและสวิตช์ป้องกันการคัดลอกผลงาน",
      bullets: [
        "กดเมนู 'งานของฉัน' (/my-thesis) เพื่ออัปเดตชื่อหัวข้อวิจัย, สรุปไอเดีย, ระเบียบวิธีวิจัย, บันทึกส่วนตัว (Student Notes) และแนบลิงก์ร่างงานหลัก 3 ช่อง (ร่างเล่ม, สไลด์, โค้ด/ข้อมูล)",
        "ค่าเริ่มต้นของลิงก์เอกสารหลักจะเป็น 'ส่วนตัว (เฉพาะคุณและอาจารย์)' เพื่อนนักศึกษาคนอื่นจะไม่เห็น หากต้องการเปิดแชร์ให้เพื่อนเห็นสามารถติ๊กเปิดได้เอง (ขึ้นอยู่กับนโยบายของกลุ่ม)",
        "หมายเหตุ: เปอร์เซ็นต์ความคืบหน้าบทที่ 1–5 และเกณฑ์สำเร็จการศึกษา (Milestones) จะอัปเดตโดยอาจารย์ที่ปรึกษาหลักหรือที่ปรึกษาร่วมที่ดูแลคุณเท่านั้น",
      ],
    },
    {
      step: "ขั้นตอนที่ 7",
      title: "ห้องแชตกับอาจารย์ & ผู้ช่วยวิจัยอัจฉริยะ (Thesis AI Assistant) 🤖",
      icon: Bot,
      bullets: [
        "กดปุ่ม 'แชตสนทนา' มุมขวาล่าง (/chat) เพื่อสนทนาสดหรือฝากข้อความออฟไลน์กับอาจารย์ (รองรับแนบลิงก์ URL เท่านั้น และลบ Log อัตโนมัติตามกำหนดระบบ)",
        `คลิกที่ 'Thesis AI Assistant' ที่ปักหมุดด้านบนสุดของรายชื่อแชต (${
          aiAgentEnabled
            ? "เปิดใช้งานอยู่ในระบบ"
            : "ขึ้นอยู่กับการเปิดใช้งานโดยผู้ดูแลระบบ"
        }) หรือกดปุ่มลัด '✨ AI เตรียมพบอาจารย์' จากการ์ดหน้าหลัก / หน้ารายละเอียด`,
        `ผู้ช่วย AI อ่านข้อมูลวิทยานิพนธ์ของตัวคุณเอง (บทที่ 1–5, รอบ Revise, Checklist ค้างส่ง, เกณฑ์จบ, คอมเมนต์, ห้องสมุดวิจัย, ประกาศและกระทู้ Mentor) เพื่อช่วยวางแผนงานและเตรียมพบอาจารย์ มีปุ่มคำถามด่วน, ปุ่มคัดลอก และปุ่มล้างประวัติ (${aiQuotaText})`,
        "ปลอดภัยและเคารพจริยธรรมวิชาการ: ทำงานโหมดอ่านอย่างเดียว ตอบเฉพาะเรื่องงานวิจัย/วิทยานิพนธ์ ไม่เขียนบทแทนทั้งหมด และห้ามพิมพ์ข้อมูลส่วนบุคคลอ่อนไหว (เช่น เลขบัตรประชาชน รหัสผ่าน ข้อมูลผู้ป่วย) ลงในแชต AI",
      ],
    },
    {
      step: "ขั้นตอนที่ 8",
      title: `ระบบพี่เลี้ยงวิจัย (Mentor) และรางวัล The Best Mentor 🏆`,
      icon: Award,
      bullets: [
        `เกณฑ์เครื่องหมาย 🎓 Mentor: นักศึกษาที่มีความคืบหน้าเฉลี่ยรวมตั้งแต่ ${mentorThreshold}% ขึ้นไป จะได้รับเครื่องหมาย 'Mentor' อัตโนมัติ`,
        `นักศึกษาที่ความคืบหน้าน้อยกว่า ${mentorThreshold}% สามารถเปิดคำถามในเมนู ชื่อของคุณ (▾) → 'พี่เลี้ยงวิจัย (Mentor)' แยกตามบทที่ 1–5 เพื่อขอคำแนะนำจากเพื่อน Mentor ในระดับหลักสูตรเดียวกันได้`,
        "ผู้ตั้งคำถามกดเลือก '⭐ เลือกเป็นประโยชน์สูงสุด' ให้คำแนะนำที่ช่วยได้จริง เพื่อมอบรางวัล 🏆 The Best Mentor ประจำระดับหลักสูตร",
      ],
    },
    {
      step: "ขั้นตอนที่ 9",
      title: "พิมพ์ PDF สรุปก่อนเข้าพบอาจารย์, ข่าวสาร และประเมินระบบ",
      icon: Printer,
      image: "/manual/05-pdf-report.png",
      caption:
        "ตัวอย่างแบบสรุปความคืบหน้าวิทยานิพนธ์ (PDF) รวมบันทึกรายบท ลิงก์ Revise และ Checklist",
      bullets: [
        "กด 'PDF สรุปของฉัน' บนหน้าหลักหรือหน้า 'งานของฉัน' ระบบจัดหน้า A4 พื้นขาวคมชัด ครบทั้งหัวข้อวิจัย, วันนัด, Next Action, Revision Checklist, บทที่ 1–5 (รวมลิงก์ Revise ทุกฉบับที่เปิดสิทธิ์), เกณฑ์จบ และข้อเสนอแนะล่าสุด พร้อมช่องจดบันทึกขณะเข้าพบอาจารย์",
        "ติดตามแบบฟอร์ม/ประกาศสำคัญที่เมนู 'ข่าวสาร & ลิงก์' (/announcements) และแถบประกาศด้านบน (Announcement Bar)",
        "ประเมินความพึงพอใจหรือแจ้งปัญหาวิจัยแบบเป็นความลับ (เลือกไม่ระบุตัวตนได้) ที่เมนู ชื่อของคุณ (▾) → 'ประเมินระบบ & แจ้งปัญหาวิจัย' (/feedback)",
      ],
    },
  ];
}

function buildStaffGuideSections(
  mentorThreshold: number,
  aiDailyLimit: number,
  aiDailyTokenLimit: number
): GuideSection[] {
  const tokenCapText =
    aiDailyTokenLimit > 0
      ? `${aiDailyTokenLimit.toLocaleString("th-TH")} tokens/วัน`
      : "ไม่จำกัด (ตั้งเพดานได้ที่แท็บตั้งค่าเว็บไซต์)";

  return [
    {
      step: "ส่วนที่ 1",
      title: "ภาพรวมแดชบอร์ด แยกกลุ่ม ป.โท / ป.เอก และค้นหาด่วน Ctrl + K",
      icon: GraduationCap,
      bullets: [
        "อาจารย์และผู้ดูแลระบบสามารถสลับดูภาพรวม 'ทั้งหมด / ป.โท / ป.เอก' บนหน้าหลัก (/) กรองเฉพาะนักศึกษาในความดูแล, เรียงลำดับตามความคืบหน้า/วันอัปเดต, ส่งออกไฟล์ Excel (.csv) และเปิดหน้ารายงานรวม (/report) ได้ทันที",
        "สังเกต กระดิ่งแจ้งเตือน 🔔 มุมขวาบน เพื่อรับแจ้งเตือนเมื่อนักศึกษากดส่งงานใน Revision Checklist ('แก้เสร็จแล้ว (รอตรวจ)'), ตอบกลับคอมเมนต์, ส่งแชต หรือแชร์เอกสารใหม่เข้าห้องสมุดส่วนกลาง",
        "ใช้คีย์ลัด Ctrl + K เพื่อค้นหานักศึกษา หัวข้อวิจัย บันทึกรายบท ห้องสมุดวิจัย คอมเมนต์ หรือเปิดห้องแชตกับนักศึกษาได้ทันทีจากทุกหน้า",
      ],
    },
    {
      step: "ส่วนที่ 2",
      title: "การปรับ % บทที่ 1–5, เกณฑ์จบ (Milestones), นัดหมาย และ Meeting Notes",
      icon: SlidersHorizontal,
      bullets: [
        "เข้าเมนู 'จัดการนักศึกษา' หรือ 'ผู้ดูแลระบบ' (/advisor) → แท็บ 'อัปเดตความคืบหน้า': เลือกนักศึกษาเพื่อเลื่อนแถบ % บทที่ 1–5, ติ๊กเกณฑ์สำเร็จการศึกษา (แยกชุดเกณฑ์ ป.โท และ ป.เอก ได้อิสระ), ตั้งสถานะ (ON_TRACK / NEEDS_ATTENTION / AT_RISK / COMPLETED), นัดพบครั้งถัดไป (In-Class / Online) และบันทึก Meeting Note",
        "อาจารย์ที่ปรึกษาร่วม (Co-Advisor) สามารถอัปเดตความคืบหน้าและบันทึกการให้คำปรึกษาเฉพาะนักศึกษาในความดูแลของตนเองได้",
        "ผู้ดูแลระบบและอาจารย์ที่ปรึกษาหลักสามารถปรับแก้หัวข้อเกณฑ์สำเร็จการศึกษาของ ป.โท และ ป.เอก เองได้ผ่านปุ่มตั้งค่าเกณฑ์จบ",
      ],
    },
    {
      step: "ส่วนที่ 3",
      title:
        "ตรวจลิงก์รอบ Revise หลายฉบับ & Revision Action Checklist (+ AI แตก Checklist)",
      icon: ClipboardCheck,
      bullets: [
        "ในหน้ารายละเอียดนักศึกษา (/students/[id]) คลิกแต่ละบทเพื่อดู 'ไทม์ไลน์พัฒนาการลิงก์เอกสาร / รอบ Revise' เรียงตามลำดับ (#1, #2, ... พร้อมป้าย 'ล่าสุด' และวันที่เพิ่ม — เฉพาะลิงก์ที่นักศึกษาตั้งสิทธิ์ให้อาจารย์หรือกลุ่มเห็น)",
        "ใช้กล่อง 'Checklist รายการแก้ไขค้างส่ง (Revision Action Items)' เพื่อสั่งงานแก้ไขเป็นรายข้อพร้อมระบุบทและกำหนดส่ง เมื่อนักศึกษากด 'แก้เสร็จแล้ว (ส่งตรวจ)' อาจารย์สามารถกด 'ตรวจรับรอง ✓' หรือ 'ส่งกลับแก้ไข' ได้ในคลิกเดียว",
        "ปุ่ม '✨ AI แตกจากบันทึก/คอมเมนต์' (Human-in-the-loop): ให้ AI อ่าน Meeting Note และคอมเมนต์ล่าสุดแล้วแตกออกมาเป็นรายการแก้ไข 2–6 ข้อ จากนั้นอาจารย์ติ๊กเลือกหรือแก้ข้อความก่อนกดยืนยันเพิ่มลง Checklist (AI ไม่บันทึกเองโดยพลการ)",
      ],
      highlightCards: [
        {
          title: "📑 เห็นพัฒนาการ Revise ครบทุกรอบ",
          desc: "เปิดดู Draft 1 → Revise 1 → Final เทียบความก้าวหน้าในแต่ละบทได้ทันที",
          tone: "indigo",
        },
        {
          title: "✅ ตรวจรับรองงานเป็นรายข้อ",
          desc: "นักศึกษาส่งตรวจ → กระดิ่งแจ้งเตือนอาจารย์ → กดรับรองหรือส่งกลับแก้ไข",
          tone: "amber",
        },
        {
          title: "✨ AI ช่วยแตก Checklist",
          desc: "แปลงบันทึกการประชุมยาวๆ เป็นรายการแก้ไขพร้อมระบุบทให้กดยืนยันได้เร็วขึ้น",
          tone: "violet",
        },
      ],
    },
    {
      step: "ส่วนที่ 4",
      title: "ผู้ช่วยวิจัย AI สำหรับอาจารย์: AI Brief, ห้องแชต AI & ร่างสรุปรายงาน /report",
      icon: Bot,
      bullets: [
        "ปุ่ม '✨ AI สรุป Brief ก่อนเข้าพบ' ในหน้า /students/[id]: กด 1 คลิกเพื่อเปิดห้องแชต AI พร้อมสรุปภาพรวมนักศึกษาคนนั้น (บทที่นิ่งนาน, รอบ Revise, Checklist ค้าง/รอตรวจ, คอมเมนต์ล่าสุด และประเด็นควรถาม)",
        "ในห้องแชต (/chat → Thesis AI Assistant): ใช้ถามภาพรวมกลุ่มเสี่ยง (AT_RISK / ไม่อัปเดต >14 วัน), เช็กตารางนัดหมายที่กำลังจะถึง, ช่วยร่าง Meeting Note/Next Action เพื่อคัดลอกไปวาง หรือสรุปคลังเอกสารในห้องสมุดวิจัยส่วนกลาง",
        "ในหน้ารายงานรวม (/report): กดปุ่ม '✨ ให้ AI ร่างบทสรุปผู้บริหาร' เพื่อวิเคราะห์สถิติ ป.โท/ป.เอก เป็นบทสรุปเชิงวิชาการที่แก้ไขข้อความได้และเลือกให้พิมพ์ติดลงหน้า A4/PDF สำหรับนำเสนอในที่ประชุมหลักสูตร",
      ],
    },
    {
      step: "ส่วนที่ 5",
      title: "ห้องสมุดวิจัยส่วนกลาง (/library), แชต & การลบ Log อัตโนมัติ",
      icon: Library,
      bullets: [
        "อาจารย์สามารถเก็บลิงก์ Paper/Template ในห้องสมุดส่วนตัว และติ๊กแชร์เข้า 'ห้องสมุดวิจัยส่วนกลาง' เลือกเฉพาะ ป.โท, ป.เอก หรือทั้ง 2 กลุ่มได้ทันที (Admin มีปุ่ม 'ยกเลิกแชร์' เพื่อดูแลความเรียบร้อยของคลังส่วนกลาง)",
        "ในหน้าห้องแชต (/chat) อาจารย์ที่ปรึกษาหลักและ Admin สามารถกดปุ่ม 'ตั้งค่าลบ Log อัตโนมัติ' เพื่อกำหนดจำนวนวันเก็บประวัติแชตและประวัติแชต AI (เช่น 30 วัน) ช่วยประหยัดพื้นที่ฐานข้อมูล",
      ],
    },
    {
      step: "ส่วนที่ 6",
      title: "แผงผู้ดูแลระบบ (Admin): จัดการบัญชี 4 สิทธิ์, สถานะ PDPA & AI Token Monitor",
      icon: Activity,
      bullets: [
        "เข้าเมนู 'ผู้ดูแลระบบ' → แท็บ 'อาจารย์ & ผู้ใช้' (/advisor?tab=users) เพื่อสร้าง/เปลี่ยนบทบาท/เปลี่ยนระดับ ป.โท–ป.เอก และรีเซ็ตรหัสผ่านของทุกบัญชี",
        "ติดตามการรับทราบ PDPA: ดูการ์ดสรุปสัดส่วนบัญชีที่ยืนยัน PDPA (v1.0) แล้ว และดูป้าย '✓ PDPA v1.0' พร้อมวันเวลาที่กดยืนยันในแต่ละแถวของตารางผู้ใช้",
        `ติดตาม AI Token Usage Monitor: ดูปริมาณ Token จริงที่ระบบใช้ (วันนี้ / 7 วัน / 30 วัน แยก Input–Output), กราฟแนวโน้ม 7 วัน, สัดส่วนแยกตามฟีเจอร์ (แชต AI / แตก Checklist / ร่างสรุปรายงาน), Top 5 ผู้ใช้ และแถบวัดเพดาน Token รายวัน (ปัจจุบัน: ${tokenCapText})`,
      ],
    },
    {
      step: "ส่วนที่ 7",
      title: "ตั้งค่าระบบ (Branding, โควต้า AI, Custom System Prompt, Mentor & Backup)",
      icon: Shield,
      bullets: [
        `เข้าแท็บ 'ตั้งค่าเว็บไซต์' (/advisor?tab=branding) เพื่อปรับชื่อหลักสูตร โลโก้ โทนสี นโยบายแชร์ลิงก์เพื่อน เกณฑ์ Mentor (ปัจจุบัน ≥ ${mentorThreshold}%) และแถบข้อความวิ่งด้านบน (Announcement Bar)`,
        `ควบคุมผู้ช่วย AI ได้เต็มที่: สวิตช์เปิด–ปิด AI ทั้งระบบ, โควต้าข้อความต่อคนต่อวัน (ปัจจุบัน ${
          aiDailyLimit > 0 ? `${aiDailyLimit} ครั้ง/วัน` : "ไม่จำกัด"
        }), เพดาน Token รายวันของทั้งระบบ (Auto-stop เมื่อถึงเพดาน) และช่อง 'คำสั่งเสริมเฉพาะหลักสูตร (Additional System Prompt)' พร้อมแม่แบบสำเร็จรูป 3 ชุด (IEEE / APA 7th / เกณฑ์ตีพิมพ์)`,
        "ดาวน์โหลด Full JSON Backup (รวมบัญชีผู้ใช้ สถานะ PDPA วิทยานิพนธ์ บันทึก/ลิงก์รายบท Checklist ห้องสมุดวิจัย Mentor และข้อเสนอแนะ ไม่รวมรหัสผ่าน) เก็บไว้สำรองได้ทุกเมื่อ",
      ],
    },
  ];
}

export default function StudentGuideClient({
  branding,
  userRole = "STUDENT",
}: {
  branding: SiteBranding;
  userRole?: UserRole;
}) {
  const defaultEdition: "student" | "staff" =
    userRole === "STUDENT" ? "student" : "staff";
  const [edition, setEdition] = useState<"student" | "staff">(defaultEdition);

  const mentorThreshold = branding.mentorThresholdPercent ?? 50;
  const aiAgentEnabled = branding.aiAgentEnabled ?? true;
  const aiDailyLimit = branding.aiAgentDailyLimit ?? 30;
  const aiDailyTokenLimit = branding.aiDailyTokenLimit ?? 0;

  const isStaffEdition = edition === "staff";
  const sections = isStaffEdition
    ? buildStaffGuideSections(mentorThreshold, aiDailyLimit, aiDailyTokenLimit)
    : buildStudentGuideSections(mentorThreshold, aiAgentEnabled, aiDailyLimit);

  return (
    <div className="space-y-6">
      {/* Top Action Bar & Edition Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าภาพรวมกลุ่มวิจัย
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setEdition("student")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                !isStaffEdition
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              ฉบับนักศึกษา
            </button>
            <button
              type="button"
              onClick={() => setEdition("staff")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                isStaffEdition
                  ? "bg-purple-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              ฉบับอาจารย์ &amp; Admin
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            {isStaffEdition
              ? "พิมพ์ / บันทึกคู่มืออาจารย์ & Admin (PDF)"
              : "พิมพ์ / บันทึกคู่มือนักศึกษา (PDF)"}
          </button>
        </div>
      </div>

      {/* Cover Header */}
      <header
        className={`rounded-2xl border p-6 sm:p-8 text-white shadow-sm print:bg-white print:text-slate-900 print:border-2 print:border-slate-800 ${
          isStaffEdition
            ? "border-purple-200 bg-gradient-to-br from-purple-700 to-indigo-900"
            : "border-indigo-200 bg-gradient-to-br from-indigo-600 to-indigo-800"
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-200 print:text-indigo-700">
          <BookOpen className="h-4 w-4" />
          {isStaffEdition ? "Advisor & Admin Guide" : "Student User Guide"} ·{" "}
          {branding.siteName}
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
          {isStaffEdition
            ? "คู่มือการใช้งานระบบติดตามความคืบหน้าวิทยานิพนธ์ (ฉบับอาจารย์ & ผู้ดูแลระบบ)"
            : "คู่มือการใช้งานระบบติดตามความคืบหน้าวิทยานิพนธ์ (ฉบับนักศึกษา)"}
        </h1>
        <p className="mt-2 text-sm text-indigo-100 print:text-slate-600 max-w-2xl">
          {isStaffEdition
            ? "แนวทางการติดตามความคืบหน้า ป.โท/ป.เอก การตรวจรอบ Revise และ Revision Checklist การใช้ AI Brief / AI แตก Checklist / AI ร่างบทสรุปผู้บริหาร ห้องสมุดวิจัยส่วนกลาง ตลอดจนการตรวจสอบสถานะ PDPA และ AI Token Monitor"
            : "แนะนำวิธีใช้งานทีละขั้นตอนอย่างเข้าใจง่าย ตั้งแต่การยืนยัน PDPA การแนบลิงก์รอบ Revise หลายฉบับ Checklist รายการแก้ไข ห้องสมุดวิจัยส่วนตัว/ส่วนกลาง ผู้ช่วยวิจัย AI ระบบพี่เลี้ยง Mentor ไปจนถึงการออกใบสรุป PDF"}
        </p>
      </header>

      {/* Quick Checklist Summary */}
      {!isStaffEdition ? (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-2.5">
          <h2 className="text-sm sm:text-base font-bold text-emerald-950">
            สิ่งที่นักศึกษาควรทำเป็นประจำก่อนเข้าพบอาจารย์ (3 ขั้นตอนสั้นๆ)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm text-emerald-900">
            <div className="flex items-start gap-2 rounded-xl bg-white border border-emerald-200/80 p-3">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>1. อัปเดตบันทึกรายบท &amp; ลิงก์รอบ Revise</strong>{" "}
                พร้อมติ๊กส่งงานใน Revision Checklist ก่อนวันนัดอย่างน้อย 1 วัน
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-white border border-emerald-200/80 p-3">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>2. ตอบกลับข้อเสนอแนะ &amp; เตรียมประเด็นกับ AI</strong>{" "}
                กดปุ่ม &ldquo;AI เตรียมพบอาจารย์&rdquo; เพื่อสรุปประเด็นสำคัญ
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
      ) : (
        <section className="rounded-2xl border border-purple-200 bg-purple-50/50 p-5 space-y-2.5">
          <h2 className="text-sm sm:text-base font-bold text-purple-950">
            ขั้นตอนการทำงานหลักสำหรับอาจารย์ &amp; ผู้ดูแลหลักสูตร (Quick Workflow)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm text-purple-950">
            <div className="flex items-start gap-2 rounded-xl bg-white border border-purple-200/80 p-3">
              <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
              <span>
                <strong>1. ก่อนพบนักศึกษา:</strong> กด{" "}
                <strong>AI สรุป Brief</strong> ในหน้า `/students/[id]` และตรวจลิงก์รอบ Revise ล่าสุด
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-white border border-purple-200/80 p-3">
              <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
              <span>
                <strong>2. หลังให้คำปรึกษา:</strong> อัปเดต % บทที่ 1–5, บันทึก Meeting Note แล้วกด{" "}
                <strong>AI แตก Checklist</strong> เพื่อติดตามงานแก้
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-white border border-purple-200/80 p-3">
              <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
              <span>
                <strong>3. สรุปรายงาน &amp; คุมโควต้า:</strong> ร่างบทสรุปผู้บริหารใน{" "}
                <code>/report</code> และเช็ก <strong>PDPA + AI Token Monitor</strong> ใน{" "}
                <code>/advisor</code>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Quick Feature Highlights Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 flex items-start gap-2.5">
          <Lock className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-amber-950">ลิงก์ Revise แยกสิทธิ์</p>
            <p className="text-slate-600 mt-0.5">
              เพิ่มลิงก์หลายรอบต่อบทพร้อมตั้งค่าส่วนตัว/อาจารย์/กลุ่มได้ทีละลิงก์
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 flex items-start gap-2.5">
          <Bot className="h-4 w-4 text-indigo-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-indigo-950">Thesis AI Assistant</p>
            <p className="text-slate-600 mt-0.5">
              ช่วยเตรียมพบอาจารย์ สรุป Brief แตก Checklist แนะนำ Paper และร่างสรุปรายงาน
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 flex items-start gap-2.5">
          <Library className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-emerald-950">ห้องสมุดวิจัยส่วนตัว/กลาง</p>
            <p className="text-slate-600 mt-0.5">
              เก็บ Paper ส่วนตัวและติ๊กแชร์เฉพาะกลุ่ม ป.โท / ป.เอก เข้าส่วนกลางทันที
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 flex items-start gap-2.5">
          {isStaffEdition ? (
            <Activity className="h-4 w-4 text-violet-700 shrink-0 mt-0.5" />
          ) : (
            <Crown className="h-4 w-4 text-violet-700 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-bold text-violet-950">
              {isStaffEdition ? "PDPA & AI Token Monitor" : "Mentor & Dark Mode"}
            </p>
            <p className="text-slate-600 mt-0.5">
              {isStaffEdition
                ? "ตรวจสถานะ PDPA รายบุคคล ดูกราฟ Token 7 วัน และตั้งเพดาน Token รายวันได้"
                : `ก้าวหน้า ≥ ${mentorThreshold}% เป็นพี่เลี้ยงวิจัย และสลับโหมดกลางคืนถนอมสายตาได้`}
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
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    isStaffEdition
                      ? "bg-purple-50 text-purple-700 border-purple-100"
                      : "bg-indigo-50 text-indigo-700 border-indigo-100"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${
                      isStaffEdition ? "text-purple-700" : "text-indigo-600"
                    }`}
                  >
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
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${
                        isStaffEdition ? "bg-purple-600" : "bg-indigo-500"
                      }`}
                    />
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
        <p className="inline-flex items-center justify-center gap-1.5">
          <Moon className="h-3 w-3 text-indigo-500 print:hidden" />
          <span>{branding.contactNote}</span>
        </p>
      </footer>
    </div>
  );
}
