import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { checkAiBurstRateLimit } from "@/lib/rate-limit";
import {
  checkSystemDailyTokenLimit,
  getGeminiConfig,
  recordAiUsageLog,
  runGeminiSingleGeneration,
} from "@/lib/ai-agent";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

const VALID_CHAPTERS = [
  "GENERAL",
  "chapter1",
  "chapter2",
  "chapter3",
  "chapter4",
  "chapter5",
];

interface ExtractedTaskSuggestion {
  title: string;
  chapter: string;
  note: string;
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSiteSettings();
  if (!settings.aiAgentEnabled) {
    return NextResponse.json(
      { error: "ผู้ดูแลระบบปิดใช้งานฟีเจอร์ AI ชั่วคราว" },
      { status: 403 }
    );
  }

  if (!getGeminiConfig().configured) {
    return NextResponse.json(
      { error: "ระบบผู้ช่วยวิจัย AI ยังไม่พร้อมใช้งานชั่วคราว" },
      { status: 503 }
    );
  }

  const burst = checkAiBurstRateLimit(session.id);
  if (!burst.allowed) {
    return NextResponse.json(
      {
        error: `ใช้งานถี่เกินไป กรุณารอประมาณ ${burst.retryAfterSeconds} วินาทีแล้วลองใหม่`,
      },
      { status: 429 }
    );
  }

  const sysCap = await checkSystemDailyTokenLimit(settings.aiDailyTokenLimit);
  if (sysCap.exceeded) {
    return NextResponse.json(
      {
        error:
          "ขณะนี้โควต้าการใช้งาน AI รายวันของระบบครบตามกำหนดแล้ว สามารถกลับมาใช้งานใหม่ได้ในวันพรุ่งนี้",
      },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const thesisId = String(body.thesisId || "").trim();
    const sourceText = String(body.sourceText || "").trim().slice(0, 4000);

    if (!thesisId) {
      return NextResponse.json(
        { error: "กรุณาระบุรหัสวิทยานิพนธ์ (thesisId)" },
        { status: 400 }
      );
    }

    const thesis = await prisma.thesisProfile.findUnique({
      where: { id: thesisId },
      include: {
        thesisAdvisors: { select: { userId: true } },
        meetingNotes: {
          orderBy: { meetingDate: "desc" },
          take: 4,
          include: { author: { select: { name: true } } },
        },
        comments: {
          where: { parentId: null },
          orderBy: { createdAt: "desc" },
          take: 6,
          include: { author: { select: { name: true, role: true } } },
        },
        revisionTasks: {
          select: { title: true, status: true },
          take: 30,
        },
      },
    });

    if (!thesis) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลวิทยานิพนธ์นี้" },
        { status: 404 }
      );
    }

    const isOwnerStudent =
      session.role === "STUDENT" && thesis.studentId === session.id;
    const isFacultyManager =
      session.role === "ADMIN" ||
      session.role === "ADVISOR" ||
      (session.role === "CO_ADVISOR" &&
        (thesis.coAdvisorId === session.id ||
          thesis.advisorId === session.id ||
          thesis.thesisAdvisors.some((ta) => ta.userId === session.id)));

    if (!isOwnerStudent && !isFacultyManager) {
      return NextResponse.json(
        { error: "คุณไม่มีสิทธิ์ใช้งานฟีเจอร์นี้ในวิทยานิพนธ์นี้" },
        { status: 403 }
      );
    }

    const contextBlocks: string[] = [
      `หัวข้อวิทยานิพนธ์: ${thesis.titleTh}`,
    ];

    if (sourceText) {
      contextBlocks.push(`ข้อความต้นทางที่ผู้ใช้ระบุ:\n${sourceText}`);
    } else {
      if (thesis.nextAction.trim()) {
        contextBlocks.push(`Next Action ปัจจุบัน: ${thesis.nextAction}`);
      }
      if (thesis.meetingNotes.length > 0) {
        contextBlocks.push(
          "บันทึกการให้คำปรึกษาล่าสุด:\n" +
            thesis.meetingNotes
              .map(
                (m, i) =>
                  `${i + 1}. (${m.author.name}) สรุป: ${m.summary}${
                    m.nextAction ? ` | Next Action: ${m.nextAction}` : ""
                  }`
              )
              .join("\n")
        );
      }
      if (thesis.comments.length > 0) {
        contextBlocks.push(
          "ข้อเสนอแนะจากอาจารย์ล่าสุด:\n" +
            thesis.comments
              .map((c, i) => `${i + 1}. (${c.author.name}): ${c.content}`)
              .join("\n")
        );
      }
    }

    if (
      !sourceText &&
      !thesis.nextAction.trim() &&
      thesis.meetingNotes.length === 0 &&
      thesis.comments.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "ยังไม่มีบันทึกการประชุมหรือข้อเสนอแนะในวิทยานิพนธ์นี้ ลองวางข้อความคำแนะนำในช่องด้านบนเพื่อให้ AI แตกเป็นรายการ Checklist แทนครับ",
        },
        { status: 400 }
      );
    }

    if (thesis.revisionTasks.length > 0) {
      contextBlocks.push(
        "รายการ Checklist ที่มีอยู่แล้ว (หลีกเลี่ยงการสร้างซ้ำ):\n" +
          thesis.revisionTasks
            .map((t) => `- ${t.title} [${t.status}]`)
            .join("\n")
      );
    }

    const systemInstruction = [
      "คุณคือผู้ช่วยสกัดรายการสิ่งที่ต้องแก้ไขวิทยานิพนธ์ (Revision Action Checklist Extractor)",
      "หน้าที่: อ่านบันทึกการให้คำปรึกษา ข้อเสนอแนะ หรือข้อความต้นทาง แล้วแตกออกมาเป็นรายการแก้ไขที่ชัดเจน ปฏิบัติได้จริง จำนวน 2 ถึง 6 ข้อ",
      'ตอบกลับเป็น JSON เท่านั้น ในรูปแบบ: { "tasks": [ { "title": "ชื่องานสั้นกระชับไม่เกิน 140 ตัวอักษร", "chapter": "GENERAL | chapter1 | chapter2 | chapter3 | chapter4 | chapter5", "note": "รายละเอียดเสริมสั้นๆ (ว่างได้)" } ] }',
      "กฎสำคัญ:",
      "- อ้างอิงจากข้อความที่ให้มาจริงเท่านั้น ห้ามแต่งประเด็นที่ไม่เกี่ยวข้องขึ้นมาเอง",
      "- ใช้ภาษาไทยวิชาการที่ชัดเจน กระชับ และไม่ซ้ำกับ Checklist เดิมที่มีอยู่แล้ว",
      "- ห้ามใส่ markdown code fence นอก JSON",
    ].join("\n");

    const result = await runGeminiSingleGeneration({
      systemInstruction,
      userPrompt: contextBlocks.join("\n\n"),
      responseMimeType: "application/json",
      temperature: 0.25,
      maxOutputTokens: 1200,
    });

    await recordAiUsageLog({
      userId: session.id,
      feature: "EXTRACT_TASKS",
      usage: result.usage,
    });

    let parsedTasks: ExtractedTaskSuggestion[] = [];
    try {
      const cleaned = result.text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const obj = JSON.parse(cleaned) as {
        tasks?: Array<Record<string, unknown>>;
      };
      const arr = Array.isArray(obj.tasks)
        ? obj.tasks
        : Array.isArray(obj)
        ? (obj as unknown as Array<Record<string, unknown>>)
        : [];
      parsedTasks = arr
        .map((item) => ({
          title: String(item.title || "").trim().slice(0, 200),
          chapter: VALID_CHAPTERS.includes(String(item.chapter))
            ? String(item.chapter)
            : "GENERAL",
          note: String(item.note || "").trim().slice(0, 500),
        }))
        .filter((t) => t.title.length > 0)
        .slice(0, 8);
    } catch {
      return NextResponse.json(
        { error: "ไม่สามารถจัดรูปแบบรายการ Checklist จาก AI ได้ กรุณาลองอีกครั้ง" },
        { status: 500 }
      );
    }

    if (parsedTasks.length === 0) {
      return NextResponse.json(
        { error: "ไม่พบประเด็นที่ต้องแก้ไขเพิ่มเติมจากข้อมูลล่าสุด" },
        { status: 200 }
      );
    }

    return NextResponse.json({ tasks: parsedTasks });
  } catch (error) {
    console.error("Extract revision tasks error:", error);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดระหว่างเชื่อมต่อระบบ AI กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
