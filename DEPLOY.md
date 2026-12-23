# คู่มือการนำขึ้นเว็บไซต์จริง (Vercel + PostgreSQL ฟรี)

โปรเจกต์นี้ถูกตั้งค่าให้พร้อม Deploy บน **Vercel** ร่วมกับฐานข้อมูล **PostgreSQL (Neon หรือ Supabase ฟรี)** แบบอัตโนมัติ โดยเมื่อ Deploy ครั้งแรก ระบบจะสร้างตารางฐานข้อมูล (`prisma db push`) และสร้างบัญชี **System Admin เริ่มต้น** (`seed-if-empty.ts`) ให้อัตโนมัติโดยไม่ลบข้อมูลเดิมในการ Deploy ครั้งถัดไป

---

## ขั้นตอนที่ 1: นำโค้ดขึ้น GitHub

1. เข้าไปที่ https://github.com/new เพื่อสร้าง Repository ใหม่ (ตั้งชื่อเช่น `thesis-progress-tracker` จะเลือก Private หรือ Public ก็ได้) **ไม่ต้องติ๊ก Add a README**
2. รันคำสั่งต่อไปนี้ในโฟลเดอร์โปรเจกต์ (เปลี่ยน `<USERNAME>` และ `<REPO>` เป็นของคุณ):

```bash
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git branch -M main
git push -u origin main
```

---

## ขั้นตอนที่ 2: สร้างฐานข้อมูล PostgreSQL ฟรี (เลือก 1 วิธี)

### วิธี A: ใช้ Neon (ง่ายที่สุด — 1 คลิก ไม่ต้องตั้งค่า Pooler)
1. สมัครฟรีที่ https://neon.tech (ล็อกอินด้วย GitHub ได้ทันที)
2. กด **New Project** → เลือก Region **AWS Asia Pacific (Singapore)** → กด **Create project**
3. คัดลอก **Connection string** (ขึ้นต้นด้วย `postgresql://...`) เก็บไว้

### วิธี B: ใช้ Supabase
1. สมัครฟรีที่ https://supabase.com → กด **New Project** (เลือก Region Singapore)
2. ไปที่ **Connect** (ด้านบน) → แท็บ **ORM / Prisma** หรือ **Session pooler (พอร์ต 5432)**
3. คัดลอก Connection String (เช่น `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`) และแทนที่ `[YOUR-PASSWORD]` ด้วยรหัสผ่านฐานข้อมูลที่คุณตั้ง

---

## ขั้นตอนที่ 3: Deploy บน Vercel

1. เข้า https://vercel.com (ล็อกอินด้วย GitHub)
2. กด **Add New... → Project** → เลือก Repository `thesis-progress-tracker` → กด **Import**
3. เปิดหัวข้อ **Environment Variables** แล้วเพิ่มตัวแปรที่จำเป็น:
   - `DATABASE_URL` = *(วาง Connection String จากขั้นตอนที่ 2)*
   - `JWT_SECRET` = *(จำเป็นบน Production — พิมพ์ข้อความสุ่มยาวๆ อย่างน้อย 32 ตัวอักษร เช่น `my-thesis-tracker-secret-2026-x9k2m7p4q8`)*
   - `GEMINI_API_KEY` = *(จำเป็นสำหรับฟีเจอร์ Thesis AI Assistant ในห้องแชต `/chat` — รับคีย์ได้ที่ https://aistudio.google.com/apikey)*
   - *(ไม่บังคับ)* `GEMINI_MODEL` = ค่าเริ่มต้นคือ `gemini-2.5-flash`
   - *(ไม่บังคับ)* `INITIAL_ADMIN_EMAIL` และ `INITIAL_ADMIN_PASSWORD` สำหรับกำหนดบัญชีผู้ดูแลระบบเริ่มต้นในการ Deploy ครั้งแรก (หากไม่กำหนด ระบบจะใช้ `admin@university.ac.th` / `Admin@1234`)
4. กดปุ่ม **Deploy** แล้วรอประมาณ 1–2 นาที

เมื่อ Deploy สำเร็จ คุณจะได้ลิงก์เว็บไซต์จริง เช่น `https://your-project.vercel.app` ให้เข้าสู่ระบบด้วยบัญชี Admin เพื่อเปลี่ยนรหัสผ่านทันที และสร้างบัญชีอาจารย์/นักศึกษาในหน้า **ผู้ดูแลระบบ** ได้เลยครับ!

---

## หมายเหตุกรณีต้องการเติมข้อมูลตัวอย่าง (Demo Mode)

หากต้องการเติมข้อมูลตัวอย่างสำหรับสาธิตระบบ สามารถรัน `npm run db:seed` ในเครื่องที่เชื่อมต่อกับฐานข้อมูลทดสอบ (รหัสผ่านบัญชีตัวอย่าง: `password123`)
