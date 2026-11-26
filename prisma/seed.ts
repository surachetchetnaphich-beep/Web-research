import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function seedDemoData(prisma: PrismaClient) {
  console.log("Seeding database with realistic Thai Master's thesis group data...");

  // Clear existing data in safe order
  await prisma.comment.deleteMany();
  await prisma.meetingNote.deleteMany();
  await prisma.thesisProfile.deleteMany();
  await prisma.user.deleteMany();

  const defaultPassHash = await bcrypt.hash("password123", 10);

  // 1. Main Advisor (Admin)
  const advisor = await prisma.user.create({
    data: {
      email: "advisor@university.ac.th",
      passwordHash: defaultPassHash,
      name: "รศ.ดร.สมชาย วิทยาการ",
      role: "ADVISOR",
      department: "ภาควิชาวิทยาการคอมพิวเตอร์และปัญญาประดิษฐ์",
    },
  });

  // 2. Co-Advisors
  const coAdvisor1 = await prisma.user.create({
    data: {
      email: "coadvisor1@university.ac.th",
      passwordHash: defaultPassHash,
      name: "ผศ.ดร.วิภาดา นวัตกรรม",
      role: "CO_ADVISOR",
      department: "ภาควิชาวิทยาการข้อมูลและการวิเคราะห์",
    },
  });

  const coAdvisor2 = await prisma.user.create({
    data: {
      email: "coadvisor2@university.ac.th",
      passwordHash: defaultPassHash,
      name: "อ.ดร.ธนกฤต ข้อมูลศาสตร์",
      role: "CO_ADVISOR",
      department: "ภาควิชาวิศวกรรมซอฟต์แวร์และปฏิสัมพันธ์มนุษย์-คอมพิวเตอร์",
    },
  });

  // 3. 10 Master's Students with realistic Thai thesis progress
  const now = new Date();
  const daysAgo = (d: number, hours = 10) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hours, 30, 0, 0);
    return dt;
  };

  const studentsSeed = [
    {
      email: "nattapong@student.ac.th",
      name: "นายณัฐพงศ์ เจริญสุข",
      studentCode: "67101001",
      coAdvisorId: coAdvisor1.id,
      titleTh: "การจำแนกภาพถ่ายรังสีทรวงอกเพื่อคัดกรองโรคปอดอักเสบด้วย Vision Transformer และ Explainable AI",
      titleEn: "Chest X-Ray Classification for Pneumonia Screening Using Vision Transformer and Explainable AI",
      researchArea: "AI & Healthcare",
      ideaSummary:
        "พัฒนาโมเดล Deep Learning ที่ไม่เพียงแต่คัดกรองความผิดปกติในภาพเอกซเรย์ปอดได้แม่นยำ แต่ยังแสดง Heatmap อธิบายตำแหน่งรอยโรคเพื่อให้รังสีแพทย์ตรวจสอบความน่าเชื่อถือได้จริงในโรงพยาบาลชุมชน",
      methodology:
        "ใช้ชุดข้อมูล NIH ChestX-ray14 ร่วมกับข้อมูลโรงพยาบาลท้องถิ่น 1,200 ภาพ (ผ่านจริยธรรมการวิจัย) ฝึกสอนโมเดล Swin Transformer เปรียบเทียบกับ ResNet-50 และประเมินความเข้าใจของแพทย์ด้วย Grad-CAM++ และแบบประเมิน SUS",
      studentNotes:
        "เทรนโมเดล Swin-Tiny รอบที่ 3 เสร็จแล้ว ได้ค่า AUC 0.93 แต่ยังมี False Positive ในเคสผู้ป่วยสูงอายุ กำลังทดลองปรับ Data Augmentation เพิ่มเติม",
      chapter1: 100,
      chapter2: 95,
      chapter3: 90,
      chapter4: 75,
      chapter5: 30,
      nextAction: "ส่งตารางเปรียบเทียบผล Confusion Matrix ระหว่าง Swin-T กับ DenseNet-121 และร่างโครงบทที่ 5 ภายในวันศุกร์หน้า",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(1, 14),
      meetingNotes: [
        {
          meetingDate: daysAgo(14, 10),
          summary: "ตรวจผลการทดลองเบื้องต้นในบทที่ 4 โมเดลทำงานได้ดี ควรเพิ่มการวิเคราะห์ Error Analysis เคสที่ทำนายผิดพลาด",
          nextAction: "จัดทำกลุ่มตัวอย่างเคสที่ทายผิด 20 ภาพ พร้อมขอความเห็นรังสีแพทย์",
          snapshotAvg: 68,
        },
        {
          meetingDate: daysAgo(1, 14),
          summary: "ผล Error Analysis ชัดเจนมาก เห็นปัญหาเรื่องความสว่างภาพจากเครื่องเอกซเรย์รุ่นเก่า ปรับ Histogram Equalization แล้วดีขึ้น 4%",
          nextAction: "ส่งตารางเปรียบเทียบผล Confusion Matrix ระหว่าง Swin-T กับ DenseNet-121 และร่างโครงบทที่ 5 ภายในวันศุกร์หน้า",
          snapshotAvg: 78,
        },
      ],
      comments: [
        {
          authorId: coAdvisor1.id,
          category: "FEEDBACK",
          content: "ตารางเปรียบเทียบในบทที่ 4 ชัดเจนมากครับ แนะนำให้เพิ่ม Confidence Interval (95% CI) ของค่า AUC ด้วยเพื่อความเข้มข้นทางสถิติตอนส่งตีพิมพ์วารสาร",
        },
      ],
    },
    {
      email: "pimchanok@student.ac.th",
      name: "นางสาวพิมพ์ชนก รัตนากร",
      studentCode: "67101002",
      coAdvisorId: coAdvisor1.id,
      titleTh: "ระบบสรุปและสกัดข้อกฎหมายจากคำพิพากษาศาลฎีกาภาษาไทยด้วยเทคนิค Retrieval-Augmented Generation",
      titleEn: "Thai Supreme Court Verdict Summarization and Legal Clause Extraction Using Retrieval-Augmented Generation",
      researchArea: "Thai NLP & LLM",
      ideaSummary:
        "ลดปัญหา Hallucination ของ LLM ในงานกฎหมายไทย โดยผสานฐานข้อมูลเวกเตอร์มาตราประมวลกฎหมายแพ่งและพาณิชย์เข้ากับโมเดลภาษาไทย เพื่อให้สรุปคำพิพากษาพร้อมอ้างอิงมาตราได้อย่างถูกต้อง",
      methodology:
        "เก็บคลังคำพิพากษาศาลฎีกา 3,500 คดี ทำ Chunking แบบ Legal-Structure Aware ใช้ BGE-M3 Embedding ร่วมกับ Typhoon-2 70B ประเมินด้วย ROUGE-L, Citation Accuracy และประเมินโดยผู้เชี่ยวชาญนิติศาสตร์ 3 ท่าน",
      studentNotes:
        "สร้าง Vector Index ใน Qdrant เรียบร้อยแล้ว กำลังปรับปรุง Prompt สำหรับบังคับให้อ้างอิงเลขมาตราแบบ Exact Match",
      chapter1: 100,
      chapter2: 90,
      chapter3: 80,
      chapter4: 45,
      chapter5: 10,
      nextAction: "เตรียมชุดทดสอบ 50 คำพิพากษา พร้อมเกณฑ์ให้คะแนน Citation Precision สำหรับส่งให้นักกฎหมายประเมิน",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(2, 16),
      meetingNotes: [
        {
          meetingDate: daysAgo(2, 16),
          summary: "สถาปัตยกรรม RAG สมบูรณ์ดีแล้ว พบว่าการแบ่ง Chunk ตามย่อหน้าข้อเท็จจริงและข้อกฎหมายช่วยเพิ่ม Recall ได้ถึง 18%",
          nextAction: "เตรียมชุดทดสอบ 50 คำพิพากษา พร้อมเกณฑ์ให้คะแนน Citation Precision สำหรับส่งให้นักกฎหมายประเมิน",
          snapshotAvg: 65,
        },
      ],
      comments: [
        {
          authorId: coAdvisor1.id,
          category: "SUGGESTION",
          content: "ควรทดลองเปรียบเทียบ Hybrid Search (BM25 + Dense Vector) ด้วย เพราะเลขมาตราในกฎหมายไทยมักเป็นคีย์เวิร์ดเฉพาะที่ BM25 จับได้ดีมากค่ะ",
        },
      ],
    },
    {
      email: "kittiphat@student.ac.th",
      name: "นายกิตติภัทร วงศ์สุวรรณ",
      studentCode: "67101003",
      coAdvisorId: coAdvisor2.id,
      titleTh: "การพยากรณ์ความต้องการใช้น้ำในแปลงทุเรียนอัจฉริยะด้วยเซ็นเซอร์ IoT และแบบจำลอง Time-Series Hybrid",
      titleEn: "Smart Durian Orchard Water Demand Forecasting Using IoT Sensors and Hybrid Time-Series Models",
      researchArea: "Smart Agriculture & IoT",
      ideaSummary:
        "ช่วยเกษตรกรสวนทุเรียนลดการใช้น้ำเกินจำเป็นและป้องกันความเครียดจากน้ำในช่วงออกดอก โดยพยากรณ์ความชื้นดินล่วงหน้า 48 ชั่วโมงจากข้อมูลเซ็นเซอร์ภาคสนามและพยากรณ์อากาศ",
      methodology:
        "ติดตั้งเซ็นเซอร์ความชื้นดิน อุณหภูมิ และความเข้มแสง 12 จุดในแปลงทดลอง จ.จันทบุรี เก็บข้อมูลต่อเนื่อง 6 เดือน พัฒนาโมเดล LSTM-Attention เปรียบเทียบกับ Prophet และ XGBoost",
      studentNotes:
        "เก็บข้อมูลภาคสนามครบ 4 เดือนแล้ว มีช่วงที่สัญญาณ LoRaWAN ขาดหาย 3 วัน กำลังใช้วิธี Kalman Filter เติมค่าที่หายไป",
      chapter1: 95,
      chapter2: 85,
      chapter3: 75,
      chapter4: 30,
      chapter5: 0,
      nextAction: "จัดการ Missing Data จากเซ็นเซอร์จุดที่ 4 และรัน Baseline Model (XGBoost) เพื่อดูค่า RMSE เบื้องต้น",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(3, 11),
      meetingNotes: [
        {
          meetingDate: daysAgo(3, 11),
          summary: "ข้อมูลภาคสนามมีความน่าเชื่อถือสูง ให้บันทึกวิธีการจัดการ Missing Data ในบทที่ 3 ให้ละเอียด",
          nextAction: "จัดการ Missing Data จากเซ็นเซอร์จุดที่ 4 และรัน Baseline Model (XGBoost) เพื่อดูค่า RMSE เบื้องต้น",
          snapshotAvg: 57,
        },
      ],
      comments: [],
    },
    {
      email: "siriporn@student.ac.th",
      name: "นางสาวศิริพร มณีรัตน์",
      studentCode: "67101004",
      coAdvisorId: coAdvisor2.id,
      titleTh: "การวิเคราะห์พฤติกรรมการเรียนออนไลน์เพื่อทำนายความเสี่ยงการออกกลางคันของนักศึกษาปริญญาตรี",
      titleEn: "Online Learning Behavior Analytics for Early Dropout Risk Prediction in Undergraduate Courses",
      researchArea: "Educational Data Mining",
      ideaSummary:
        "สร้างระบบแจ้งเตือนล่วงหน้า (Early Warning Dashboard) ตั้งแต่วันที่ 4 ของภาคการศึกษา จาก Log การเข้าเรียน LMS เพื่อให้อาจารย์ประจำวิชาเข้าไปช่วยเหลือกลุ่มเสี่ยงได้ทันท่วงที",
      methodology:
        "วิเคราะห์ Clickstream Log ของนักศึกษา 2,400 คน จากระบบ Moodle ย้อนหลัง 3 ภาคการศึกษา สกัดคุณลักษณะเชิงเวลา (Temporal Engagement Features) และใช้ CatBoost ร่วมกับ SHAP Value อธิบายปัจจัยเสี่ยง",
      studentNotes:
        "ได้รับอนุมัติข้อมูลแบบไม่ระบุตัวตน (Anonymized) จากสำนักทะเบียนแล้ว กำลังเขียนสคริปต์ทำความสะอาด Log",
      chapter1: 90,
      chapter2: 75,
      chapter3: 55,
      chapter4: 15,
      chapter5: 0,
      nextAction: "ส่งนิยามตัวแปร (Feature Dictionary) ทั้ง 18 ตัวแปร และผล EDA การกระจายตัวของกลุ่มเสี่ยง",
      status: "NEEDS_ATTENTION",
      lastAdvisorUpdate: daysAgo(5, 15),
      meetingNotes: [
        {
          meetingDate: daysAgo(5, 15),
          summary: "ล่าช้าจากแผนประมาณ 2 สัปดาห์เนื่องจากรอข้อมูลจากสำนักทะเบียน ตอนนี้ได้ข้อมูลแล้วให้เร่งทำ EDA และ Feature Engineering",
          nextAction: "ส่งนิยามตัวแปร (Feature Dictionary) ทั้ง 18 ตัวแปร และผล EDA การกระจายตัวของกลุ่มเสี่ยง",
          snapshotAvg: 47,
        },
      ],
      comments: [
        {
          authorId: coAdvisor2.id,
          category: "FEEDBACK",
          content: "ระวังปัญหา Data Leakage ด้วยนะครับ อย่าเผลอนำคะแนนสอบกลางภาคมาใช้ทำนายในโมเดลที่ตั้งเป้าแจ้งเตือนตั้งแต่สัปดาห์ที่ 4",
        },
      ],
    },
    {
      email: "thanawat@student.ac.th",
      name: "นายธนวัฒน์ ปัญญาดี",
      studentCode: "67101005",
      coAdvisorId: coAdvisor1.id,
      titleTh: "การตรวจจับธุรกรรมบัญชีม้าแบบเรียลไทม์ด้วย Graph Neural Networks บนเครือข่ายการโอนเงิน",
      titleEn: "Real-Time Mule Account Fraud Detection Using Graph Neural Networks on Transaction Networks",
      researchArea: "FinTech & Graph AI",
      ideaSummary:
        "แก้ปัญหาโมเดลตรวจจับทุจริตแบบเดิมที่ดูแค่ธุรกรรมเดี่ยว โดยมองเส้นทางการโอนเงินเป็นกราฟความสัมพันธ์เชิงเวลา (Temporal Graph) เพื่อจับรูปแบบการกระจายเงินของบัญชีม้าได้ภายในไม่กี่วินาที",
      methodology:
        "จำลองและปรับแต่งชุดข้อมูล Elliptic++ และชุดข้อมูลสังเคราะห์พฤติกรรมบัญชีม้าไทย พัฒนาโมเดล Temporal Graph Attention Network (TGAT) จัดการข้อมูลไม่สมดุลด้วย Focal Loss และประเมินค่า PR-AUC และ Latency",
      studentNotes:
        "เปรียบเทียบ GraphSAGE กับ TGAT บนเครื่อง GPU Lab เสร็จแล้ว TGAT ได้ PR-AUC สูงกว่า 0.07 แต่ใช้เวลา Inference นานกว่า 12ms กำลังทำ Model Quantization",
      chapter1: 100,
      chapter2: 100,
      chapter3: 95,
      chapter4: 85,
      chapter5: 60,
      nextAction: "ปรับปรุงบทที่ 5 ส่วนข้อเสนอแนะเชิงนโยบายสำหรับสถาบันการเงิน และเตรียมสไลด์ซ้อมสอบป้องกันวิทยานิพนธ์",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(1, 9),
      meetingNotes: [
        {
          meetingDate: daysAgo(1, 9),
          summary: "ความคืบหน้าดีมาก พร้อมเตรียมยื่นสอบป้องกันได้ในเดือนหน้า ขอให้ตรวจสอบความถูกต้องของรายการอ้างอิงตามรูปแบบ APA 7",
          nextAction: "ปรับปรุงบทที่ 5 ส่วนข้อเสนอแนะเชิงนโยบายสำหรับสถาบันการเงิน และเตรียมสไลด์ซ้อมสอบป้องกันวิทยานิพนธ์",
          snapshotAvg: 88,
        },
      ],
      comments: [
        {
          authorId: coAdvisor1.id,
          category: "FEEDBACK",
          content: "ผลการทดลองด้าน Latency น่าประทับใจมากค่ะ แนะนำให้สรุปเป็นกราฟ Trade-off ระหว่าง PR-AUC กับ Inference Time ในบทที่ 4 ด้วย",
        },
      ],
    },
    {
      email: "chutima@student.ac.th",
      name: "นางสาวชุติมา แสงทอง",
      studentCode: "67101006",
      coAdvisorId: coAdvisor2.id,
      titleTh: "การออกแบบแชตบอตคัดกรองภาวะซึมเศร้าเบื้องต้นสำหรับวัยรุ่นไทยด้วยหลักการบำบัดความคิดและพฤติกรรม",
      titleEn: "Designing a Preliminary Depression Screening Chatbot for Thai Adolescents Grounded in CBT Principles",
      researchArea: "HCI & Health Tech",
      ideaSummary:
        "ออกแบบประสบการณ์สนทนา (Conversational UX) ที่ปลอดภัยและลดความรู้สึกถูกตัดสินสำหรับวัยรุ่นไทย โดยผสานแบบประเมิน PHQ-9 เข้ากับการสนทนาเชิงบวกและระบบส่งต่อผู้เชี่ยวชาญเมื่อพบสัญญาณวิกฤต",
      methodology:
        "ใช้วิธีวิจัยแบบผสม (Mixed-Methods) ทำ Co-Design Workshop ร่วมกับนักจิตวิทยาคลินิก 4 ท่าน และกลุ่มตัวอย่างนักศึกษา 30 คน พัฒนาต้นแบบบน LINE OA และประเมินผลด้าน Usability, Empathy Score และความปลอดภัยของบทสนทนา",
      studentNotes:
        "ผ่านการรับรองจริยธรรมการวิจัยในมนุษย์ (IRB) เรียบร้อยแล้ว กำลังนัดหมายวันทำ Usability Testing รอบแรกกับอาสาสมัคร",
      chapter1: 100,
      chapter2: 90,
      chapter3: 85,
      chapter4: 40,
      chapter5: 15,
      nextAction: "สรุปผลการทดสอบ Usability รอบแรกจากอาสาสมัคร 15 คนแรก พร้อมถอดบทเรียนปัญหา UX ที่พบ",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(2, 13),
      meetingNotes: [
        {
          meetingDate: daysAgo(2, 13),
          summary: "ต้นแบบบทสนทนาและการวาง Safety Guardrail สำหรับข้อความเสี่ยงทำได้ดีมาก ตรวจสอบปุ่มโทรสายด่วนสุขภาพจิตให้เข้าถึงได้ภายใน 1 คลิก",
          nextAction: "สรุปผลการทดสอบ Usability รอบแรกจากอาสาสมัคร 15 คนแรก พร้อมถอดบทเรียนปัญหา UX ที่พบ",
          snapshotAvg: 66,
        },
      ],
      comments: [
        {
          authorId: coAdvisor2.id,
          category: "SUGGESTION",
          content: "ตอนเก็บข้อมูล Usability แนะนำให้บันทึก Think-Aloud Protocol ควบคู่กับเวลาที่ใช้ตอบคำถามด้วย จะช่วยให้บทที่ 4 มีข้อมูลเชิงคุณภาพที่ลึกขึ้นครับ",
        },
      ],
    },
    {
      email: "pakorn@student.ac.th",
      name: "นายปกรณ์ ลิ้มสวัสดิ์",
      studentCode: "67101007",
      coAdvisorId: coAdvisor1.id,
      titleTh: "การหาเส้นทางขนส่งสินค้าเกษตรควบคุมอุณหภูมิเพื่อลดการปล่อยก๊าซคาร์บอนด้วยอัลกอริทึม Metaheuristic",
      titleEn: "Cold-Chain Agricultural Logistics Routing Optimization for Carbon Emission Reduction Using Metaheuristics",
      researchArea: "Optimization & Supply Chain",
      ideaSummary:
        "ลดทั้งต้นทุนเชื้อเพลิงและการเน่าเสียของผลไม้สดระหว่างขนส่ง โดยออกแบบฟังก์ชันเป้าหมายหลายมิติที่คำนึงถึงการใช้พลังงานของตู้แช่เย็นและเวลาเปิดประตูรถในแต่ละจุดส่ง",
      methodology:
        "จำลองปัญหา Green Vehicle Routing Problem with Time Windows (GVRPTW) จากข้อมูลเส้นทางจริง 45 จุดส่ง พัฒนาอัลกอริทึม Adaptive Large Neighborhood Search (ALNS) ผสาน Simulated Annealing เทียบกับ Genetic Algorithm",
      studentNotes:
        "เขียนโค้ด ALNS ใน Python เสร็จแล้ว รันกับชุดข้อมูล Benchmark Solomon ได้คำตอบใกล้เคียง Optimal ภายใน 3%",
      chapter1: 100,
      chapter2: 80,
      chapter3: 70,
      chapter4: 50,
      chapter5: 20,
      nextAction: "นำเข้าข้อมูลระยะทางจริงจาก OpenRouteService และรันการทดลองเปรียบเทียบปริมาณ CO2 ที่ลดได้เทียบกับเส้นทางเดิมของบริษัท",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(4, 10),
      meetingNotes: [
        {
          meetingDate: daysAgo(4, 10),
          summary: "ผล Benchmark ดีมาก ให้นำเงื่อนไขการเสื่อมสภาพสินค้าตามอุณหภูมิมาแสดงเป็นสมการที่ชัดเจนในบทที่ 3",
          nextAction: "นำเข้าข้อมูลระยะทางจริงจาก OpenRouteService และรันการทดลองเปรียบเทียบปริมาณ CO2 ที่ลดได้เทียบกับเส้นทางเดิมของบริษัท",
          snapshotAvg: 64,
        },
      ],
      comments: [],
    },
    {
      email: "waraporn@student.ac.th",
      name: "นางสาววราภรณ์ สุขสำราญ",
      studentCode: "67101008",
      coAdvisorId: coAdvisor2.id,
      titleTh: "แนวทางการออกแบบส่วนต่อประสานแอปพลิเคชันบริการภาครัฐที่เข้าถึงได้สำหรับผู้สูงอายุไทย",
      titleEn: "Accessible User Interface Design Guidelines for Thai E-Government Mobile Applications for Older Adults",
      researchArea: "UX & Accessibility",
      ideaSummary:
        "ศึกษาอุปสรรคการใช้งานแอปพลิเคชันภาครัฐของผู้สูงอายุวัย 60-75 ปี เพื่อสร้างชุด Design System และแนวทางปฏิบัติที่ลดความสับสนเรื่องการยืนยันตัวตนและการกรอกข้อมูล",
      methodology:
        "สัมภาษณ์เชิงลึกผู้สูงอายุ 25 ราย ทำ Heuristic Evaluation ตามมาตรฐาน WCAG 2.2 AA กับแอปภาครัฐ 4 แอป ออกแบบต้นแบบปรับปรุงใน Figma และทำ A/B Testing วัด Task Completion Rate และความผิดพลาด",
      studentNotes:
        "กำลังทยอยเขียนทบทวนวรรณกรรมบทที่ 2 เรื่อง WCAG 2.2 และ Cognitive Load ในผู้สูงอายุ ยังขาดงานวิจัยเปรียบเทียบในบริบทเอเชียตะวันออกเฉียงใต้",
      chapter1: 80,
      chapter2: 50,
      chapter3: 30,
      chapter4: 0,
      chapter5: 0,
      nextAction: "สรุปตารางทบทวนวรรณกรรมอย่างน้อย 20 บทความ (ปี 2021-2026) และร่างแบบสัมภาษณ์ผู้สูงอายุเพื่อส่งขอจริยธรรมการวิจัย",
      status: "AT_RISK",
      lastAdvisorUpdate: daysAgo(8, 16),
      meetingNotes: [
        {
          meetingDate: daysAgo(8, 16),
          summary: "ความคืบหน้าบทที่ 2 และ 3 ค่อนข้างช้ากว่ากำหนด นัดติดตามงานแบบรายสัปดาห์ทุกวันพุธ 13.00 น. เพื่อให้ยื่น IRB ทันเดือนนี้",
          nextAction: "สรุปตารางทบทวนวรรณกรรมอย่างน้อย 20 บทความ (ปี 2021-2026) และร่างแบบสัมภาษณ์ผู้สูงอายุเพื่อส่งขอจริยธรรมการวิจัย",
          snapshotAvg: 32,
        },
      ],
      comments: [
        {
          authorId: coAdvisor2.id,
          category: "SUGGESTION",
          content: "อาจารย์ส่งเปเปอร์อ้างอิงเรื่อง Mobile Accessibility for Aging Population ในญี่ปุ่นและสิงคโปร์ 5 ฉบับไปให้ทางอีเมลแล้วนะครับ ลองใช้เป็นแกนหลักในบทที่ 2 ได้เลย",
        },
      ],
    },
    {
      email: "supachai@student.ac.th",
      name: "นายศุภชัย อินทร์แก้ว",
      studentCode: "67101009",
      coAdvisorId: coAdvisor1.id,
      titleTh: "การตรวจจับการโจมตีแบบ Zero-Day บนเครือข่ายองค์กรด้วย Federated Learning ที่รักษาความเป็นส่วนตัว",
      titleEn: "Privacy-Preserving Zero-Day Intrusion Detection in Enterprise Networks Using Federated Learning",
      researchArea: "Cybersecurity & Federated AI",
      ideaSummary:
        "เปิดทางให้หลายองค์กรร่วมกันฝึกโมเดลตรวจจับภัยคุกคามไซเบอร์รูปแบบใหม่โดยไม่ต้องส่งข้อมูล Traffic ลับออกนอกองค์กร ป้องกันการรั่วไหลและรับมือการโจมตีแบบ Zero-Day ได้เร็วขึ้น",
      methodology:
        "จำลองสภาพแวดล้อม 5 องค์กรด้วย Flower Framework ใช้ชุดข้อมูล CIC-IDS2018 และ UNSW-NB15 พัฒนาโมเดล Autoencoder ร่วมกับ Differential Privacy ประเมิน Detection Rate และ Communication Overhead",
      studentNotes:
        "รัน Federated Learning 5 Client สำเร็จแล้ว แต่เมื่อเปิด Differential Privacy ค่า F1-Score ลดลง 8% กำลังจูนค่า Noise Multiplier (epsilon)",
      chapter1: 100,
      chapter2: 90,
      chapter3: 85,
      chapter4: 60,
      chapter5: 20,
      nextAction: "ทำกราฟ Privacy-Utility Trade-off ที่ค่า Epsilon = 1, 3, 5, 10 และอธิบายผลกระทบต่อการตรวจจับ Zero-Day Attack",
      status: "ON_TRACK",
      lastAdvisorUpdate: daysAgo(3, 14),
      meetingNotes: [
        {
          meetingDate: daysAgo(3, 14),
          summary: "ผลการทดลองส่วน Non-IID Data น่าสนใจมาก ให้เพิ่มการทดสอบกรณีที่มี 1 Client ถูกโจมตีแบบ Model Poisoning ด้วยถ้าเวลาพอ",
          nextAction: "ทำกราฟ Privacy-Utility Trade-off ที่ค่า Epsilon = 1, 3, 5, 10 และอธิบายผลกระทบต่อการตรวจจับ Zero-Day Attack",
          snapshotAvg: 71,
        },
      ],
      comments: [],
    },
    {
      email: "kanokwan@student.ac.th",
      name: "นางสาวกนกวรรณ พิพัฒน์พงศ์",
      studentCode: "67101010",
      coAdvisorId: coAdvisor2.id,
      titleTh: "การควบคุมสัญญาณไฟจราจรอัจฉริยะแบบหลายทางแยกด้วย Multi-Agent Reinforcement Learning",
      titleEn: "Multi-Intersection Intelligent Traffic Signal Control Using Multi-Agent Reinforcement Learning",
      researchArea: "Smart City & RL",
      ideaSummary:
        "ลดความหนาแน่นและเวลารอคอยสะสมบริเวณทางแยกเชื่อมต่อในเขตเมือง โดยให้ Agent ประจำแต่ละทางแยกสื่อสารและประสานจังหวะไฟเขียวร่วมกันแทนการตั้งเวลาคงที่",
      methodology:
        "สร้างแบบจำลองโครงข่ายถนน 6 ทางแยกในโปรแกรม SUMO จากข้อมูลปริมาณรถชั่วโมงเร่งด่วน พัฒนาอัลกอริทึม QMIX เปรียบเทียบกับ Fixed-Time และ Independent DQN วัดค่า Average Waiting Time และ Queue Length",
      studentNotes:
        "สร้างแผนที่ SUMO ครบทั้ง 6 ทางแยกแล้ว พบปัญหา Agent ยังคอนเวิร์จช้าในช่วงเปลี่ยนผ่านความหนาแน่นรถ",
      chapter1: 95,
      chapter2: 85,
      chapter3: 65,
      chapter4: 25,
      chapter5: 0,
      nextAction: "ปรับสูตร Reward Function โดยถ่วงน้ำหนักความยาวแถวคอยสูงสุด (Max Queue) และส่งกราฟ Training Convergence Curve",
      status: "NEEDS_ATTENTION",
      lastAdvisorUpdate: daysAgo(6, 11),
      meetingNotes: [
        {
          meetingDate: daysAgo(6, 11),
          summary: "สภาพแวดล้อมจำลอง SUMO สมจริงมาก แต่ Reward Function ปัจจุบันทำให้รถติดสะสมในซอยรอง ให้ปรับสมการ Reward ใหม่",
          nextAction: "ปรับสูตร Reward Function โดยถ่วงน้ำหนักความยาวแถวคอยสูงสุด (Max Queue) และส่งกราฟ Training Convergence Curve",
          snapshotAvg: 54,
        },
      ],
      comments: [
        {
          authorId: advisor.id,
          category: "FEEDBACK",
          content: "อย่าลืมบันทึกวิดีโอเปรียบเทียบก่อน-หลังใน SUMO เก็บไว้ด้วยนะครับ จะช่วยให้การนำเสนอในวันสอบเห็นภาพชัดเจนมาก",
        },
      ],
    },
  ];

  for (const s of studentsSeed) {
    const user = await prisma.user.create({
      data: {
        email: s.email,
        passwordHash: defaultPassHash,
        name: s.name,
        role: "STUDENT",
        studentCode: s.studentCode,
      },
    });

    const thesis = await prisma.thesisProfile.create({
      data: {
        studentId: user.id,
        coAdvisorId: s.coAdvisorId,
        titleTh: s.titleTh,
        titleEn: s.titleEn,
        researchArea: s.researchArea,
        ideaSummary: s.ideaSummary,
        methodology: s.methodology,
        studentNotes: s.studentNotes,
        chapter1: s.chapter1,
        chapter2: s.chapter2,
        chapter3: s.chapter3,
        chapter4: s.chapter4,
        chapter5: s.chapter5,
        nextAction: s.nextAction,
        status: s.status,
        lastAdvisorUpdate: s.lastAdvisorUpdate,
      },
    });

    for (const mn of s.meetingNotes) {
      await prisma.meetingNote.create({
        data: {
          thesisId: thesis.id,
          authorId: advisor.id,
          meetingDate: mn.meetingDate,
          summary: mn.summary,
          nextAction: mn.nextAction,
          snapshotAvg: mn.snapshotAvg,
        },
      });
    }

    for (const c of s.comments) {
      await prisma.comment.create({
        data: {
          thesisId: thesis.id,
          authorId: c.authorId,
          content: c.content,
          category: c.category,
        },
      });
    }
  }

  console.log("Seed completed successfully!");
  console.log("Demo accounts (password for all: password123):");
  console.log("  Advisor (Admin): advisor@university.ac.th");
  console.log("  Co-Advisor 1:    coadvisor1@university.ac.th");
  console.log("  Co-Advisor 2:    coadvisor2@university.ac.th");
  console.log("  Students (10):   nattapong@student.ac.th ... kanokwan@student.ac.th");
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedDemoData(prisma)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
