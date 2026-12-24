# ThesisTrack — ระบบติดตามความคืบหน้าวิทยานิพนธ์ระดับบัณฑิตศึกษา (ป.โท & ป.เอก)

เว็บแอปพลิเคชันสำหรับผู้ดูแลหลักสูตร อาจารย์ที่ปรึกษาหลัก อาจารย์ที่ปรึกษาร่วม และนักศึกษาระดับปริญญาโท–ปริญญาเอก เพื่อติดตามความคืบหน้าวิทยานิพนธ์ (บทที่ 1–5) เกณฑ์สำเร็จการศึกษา ประวัติการให้คำปรึกษา ห้องแชต พี่เลี้ยงวิจัย (Mentor) และออกใบสรุป PDF

## เทคโนโลยีที่ใช้ (Tech Stack)
- **Framework**: Next.js 15 (App Router + TypeScript) + React 19
- **Styling**: Tailwind CSS + Lucide Icons + Noto Sans Thai + Dark Mode + Classic Research Cursors (ดินสอไม้ / ปากกาหมึกซึม)
- **Database**: PostgreSQL (รองรับ Neon / Supabase) ผ่าน Prisma ORM 6
- **Authentication**: JWT HTTP-Only Cookie (`jose`) + Password Hashing (`bcryptjs`) + Role-Based Access Control (RBAC) + Degree Isolation (แยกข้อมูล ป.โท / ป.เอก)

## ฟีเจอร์หลัก
- **Dashboard, My Thesis Spotlight & Revision Checklist**: ติดตามความคืบหน้าบทที่ 1–5, บันทึกและแนบ **ลิงก์เอกสารหลายรอบ Revise (สูงสุด 20 ลิงก์ต่อบท)** พร้อมกำหนดความเป็นส่วนตัวแยกทีละลิงก์ (`PRIVATE / ADVISORS / PEERS`), **Revision Action Checklist** (ส่งตรวจ → อาจารย์รับรอง พร้อมแจ้งเตือนกระดิ่ง 🔔), เกณฑ์จบ (Milestones), นัดหมายครั้งถัดไป และ Full JSON Backup
- **Personal & Shared Research Library (`/library`)**: ห้องสมุดงานวิจัยส่วนตัวสำหรับเก็บ Paper/Dataset/โน้ตสรุป และเลือกติ๊กแชร์เฉพาะรายการให้ **ป.โท** และ/หรือ **ป.เอก** แสดงในส่วนกลางและหน้าหลักทันที พร้อมค้นหาผ่าน `Ctrl + K`
- **Peer Mentor Hub (`/mentor`)**: เครื่องหมาย `Mentor` อัตโนมัติตามเกณฑ์ % ที่ Admin กำหนด, กระทู้ขอคำแนะนำรายบท และตำแหน่ง `The Best Mentor`
- **Chat Online / Offline & Thesis AI Assistant (`/chat`)**: สนทนาระหว่างนักศึกษาและอาจารย์ พร้อม **Thesis AI Assistant** ที่เชื่อมบริบททั้งระบบ (AI เตรียมพบอาจารย์, AI สรุป Brief, AI แตก Revision Checklist แบบ Human-in-the-loop, AI ร่างบทสรุปผู้บริหารใน `/report`, AI แนะนำ Paper จากห้องสมุด) คุมขอบเขต/จริยธรรมวิชาการ, ตั้ง **Additional System Prompt**, **เพดาน Token รายวันทั้งระบบ**, และ **AI Token Usage Monitor** สำหรับ Admin
- **PDPA Privacy Notice (`/privacy` & `/login`)**: ยืนยันรับทราบประกาศความเป็นส่วนตัวก่อนเข้าสู่ระบบพร้อมบันทึก `pdpaAcceptedAt / pdpaVersion` และแผงตรวจสอบสถานะ PDPA สำหรับ Admin
- **2-Edition User Guide (`/guide`)**: คู่มือใช้งานแยกแท็บ **ฉบับนักศึกษา** และ **ฉบับอาจารย์ & ผู้ดูแลระบบ** พร้อมสั่งพิมพ์ PDF ได้ทันที
- **Profile Avatar Upload (`/account`)**: อัปโหลดรูปโปรไฟล์ JPG/PNG/WebP พร้อมครอปจัตุรัสและย่อขนาดอัตโนมัติในเบราว์เซอร์
- **Announcement Bar (Marquee) & Quota-Friendly Caching**: แถบตัวหนังสือวิ่งใต้เมนู, รวม Polling บน Navbar, หยุด Polling อัตโนมัติเมื่อ Idle เพื่อให้ Neon Auto-suspend ได้ และ Cache `SiteSettings` ฝั่ง Server

## วิธีติดตั้งและรันบนเครื่อง Localhost

1. คัดลอกไฟล์ `.env.example` เป็น `.env` แล้วใส่ค่า `DATABASE_URL` (PostgreSQL), `JWT_SECRET` และ `GEMINI_API_KEY` (สำหรับฟีเจอร์ Thesis AI Assistant ในห้องแชต)
2. ติดตั้ง Dependencies และเตรียมฐานข้อมูล:

```bash
# 1. ติดตั้ง Dependencies
npm install

# 2. สร้าง Prisma Client, ซิงก์ตารางฐานข้อมูล และสร้างบัญชี Admin เริ่มต้น (หากฐานข้อมูลยังว่าง)
npm run db:setup

# 3. รันเซิร์ฟเวอร์พัฒนา (Development Server)
npm run dev
```

เปิดเบราว์เซอร์ไปที่ **http://localhost:3000**

### คำสั่งจัดการฐานข้อมูลที่มีให้ใช้งาน
- `npm run db:push` — ซิงก์ Prisma Schema กับฐานข้อมูล PostgreSQL
- `npm run db:setup` — Generate Prisma Client + Push Schema + สร้างบัญชี System Admin เริ่มต้นถ้าฐานข้อมูลว่าง (`prisma/seed-if-empty.ts`)
- `npm run db:seed` — เติมข้อมูลตัวอย่าง (Demo data)
- `npm run db:reset-demo` — ล้างฐานข้อมูลแล้วเติมข้อมูลตัวอย่างใหม่ทั้งหมด *(ระวัง: ลบข้อมูลเดิมทั้งหมด)*
- `npm run db:clean-init` — รีเซ็ตระบบให้เหลือเฉพาะบัญชี Admin เริ่มต้น *(ระวัง: ลบข้อมูลเดิมทั้งหมด)*

## บัญชีเริ่มต้น (Initial Admin)
เมื่อรัน `npm run db:setup` หรือ Deploy ครั้งแรกบนฐานข้อมูลว่าง ระบบจะสร้างบัญชี Admin เริ่มต้นตามตัวแปร `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` (ค่าเริ่มต้นหากไม่ได้กำหนด: `admin@university.ac.th` / `Admin@1234` — **ควรเปลี่ยนรหัสผ่านทันทีหลังเข้าสู่ระบบครั้งแรก**)

ดูรายละเอียดการ Deploy ขึ้น Vercel + Neon / Supabase ได้ที่ [DEPLOY.md](./DEPLOY.md)
