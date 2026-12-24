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
import {
  calculateAverageProgress,
  extractMilestoneState,
  getMilestonesForDegree,
  isInactiveStudent,
} from "@/lib/thesis-utils";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role === "STUDENT") {
    return NextResponse.json(
      { error: "เฉพาะอาจารย์และผู้ดูแลระบบเท่านั้นที่สามารถสร้างบทสรุปรายงานได้" },
      { status: 403 }
    );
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
    const body = await request.json().catch(() => ({}));
    const degreeFilter =
      body.degreeFilter === "MASTER" || body.degreeFilter === "DOCTORAL"
        ? (body.degreeFilter as "MASTER" | "DOCTORAL")
        : undefined;

    const theses = await prisma.thesisProfile.findMany({
      where: degreeFilter ? { degreeLevel: degreeFilter } : undefined,
      include: {
        revisionTasks: { select: { status: true } },
        _count: { select: { meetingNotes: true } },
      },
    });

    if (theses.length === 0) {
      return NextResponse.json(
        { error: "ยังไม่มีข้อมูลนักศึกษาสำหรับสร้างบทสรุปรายงาน" },
        { status: 400 }
      );
    }

    const masterTheses = theses.filter((t) => t.degreeLevel !== "DOCTORAL");
    const doctoralTheses = theses.filter((t) => t.degreeLevel === "DOCTORAL");

    const avg = (nums: number[]) =>
      nums.length === 0
        ? 0
        : Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);

    const chapterAvgs = {
      chapter1: avg(theses.map((t) => t.chapter1)),
      chapter2: avg(theses.map((t) => t.chapter2)),
      chapter3: avg(theses.map((t) => t.chapter3)),
      chapter4: avg(theses.map((t) => t.chapter4)),
      chapter5: avg(theses.map((t) => t.chapter5)),
    };

    const statusCounts = {
      ON_TRACK: theses.filter((t) => t.status === "ON_TRACK").length,
      NEEDS_ATTENTION: theses.filter((t) => t.status === "NEEDS_ATTENTION")
        .length,
      AT_RISK: theses.filter((t) => t.status === "AT_RISK").length,
      COMPLETED: theses.filter((t) => t.status === "COMPLETED").length,
    };

    const inactiveCount = theses.filter((t) =>
      isInactiveStudent(t.lastAdvisorUpdate, t.status)
    ).length;

    // Find milestone bottlenecks across active cohort
    const milestoneStatsMap = new Map<
      string,
      { label: string; completed: number; total: number }
    >();
    for (const t of theses) {
      const defs = getMilestonesForDegree(
        t.degreeLevel,
        settings.milestoneDefinitions,
        settings.doctoralMilestoneDefinitions
      );
      const state = extractMilestoneState(t);
      for (const m of defs) {
        const key = `${t.degreeLevel}:${m.key}`;
        const cur = milestoneStatsMap.get(key) || {
          label: `${t.degreeLevel === "DOCTORAL" ? "[ป.เอก]" : "[ป.โท]"} ${
            m.short
          }`,
          completed: 0,
          total: 0,
        };
        cur.total += 1;
        if (state[m.key]) cur.completed += 1;
        milestoneStatsMap.set(key, cur);
      }
    }

    const milestoneSummary = Array.from(milestoneStatsMap.values()).map((m) => ({
      label: m.label,
      completed: m.completed,
      total: m.total,
      percent: m.total > 0 ? Math.round((m.completed / m.total) * 100) : 0,
    }));

    const pendingTasksCount = theses.reduce(
      (sum, t) =>
        sum +
        t.revisionTasks.filter(
          (rt) => rt.status === "TODO" || rt.status === "STUDENT_DONE"
        ).length,
      0
    );

    const cohortStats = {
      siteName: settings.siteName,
      academicTerm: settings.academicTerm || "",
      scope:
        degreeFilter === "MASTER"
          ? "เฉพาะระดับปริญญาโท"
          : degreeFilter === "DOCTORAL"
          ? "เฉพาะระดับปริญญาเอก"
          : "รวมระดับปริญญาโทและปริญญาเอก",
      totalStudents: theses.length,
      overallAverageProgress: avg(theses.map((t) => calculateAverageProgress(t))),
      masterCount: masterTheses.length,
      masterAvgProgress: avg(
        masterTheses.map((t) => calculateAverageProgress(t))
      ),
      doctoralCount: doctoralTheses.length,
      doctoralAvgProgress: avg(
        doctoralTheses.map((t) => calculateAverageProgress(t))
      ),
      chapterAverages: chapterAvgs,
      statusCounts,
      inactiveOver14DaysCount: inactiveCount,
      pendingRevisionChecklistCount: pendingTasksCount,
      milestoneSummary,
    };

    const customNote = settings.aiAgentCustomPrompt?.trim()
      ? `\nบริบทเฉพาะหลักสูตรเพิ่มเติม:\n${settings.aiAgentCustomPrompt.trim()}`
      : "";

    const systemInstruction = [
      "คุณคือผู้ช่วยวิชาการสำหรับร่าง 'บทสรุปผู้บริหาร (Executive Summary)' เพื่อนำไปแสดงบนรายงานความคืบหน้าวิทยานิพนธ์สำหรับที่ประชุมหลักสูตร/ภาควิชา",
      "ข้อกำหนด:",
      "- เขียนเป็นภาษาไทยเชิงวิชาการทางการ กระชับ ชัดเจน เหมาะสำหรับพิมพ์ลงเอกสาร A4/PDF (ความยาวประมาณ 1 ย่อหน้าภาพรวม + 3–4 ข้อเสนอแนะเชิงบริหารแบบ bullet สั้นๆ)",
      "- ใช้เฉพาะตัวเลขจากข้อมูลสถิติที่ให้ไป ห้ามแต่งตัวเลขหรือชื่อบุคคลขึ้นมาเอง",
      "- วิเคราะห์จุดแข็ง จุดคอขวดของบทที่ 1–5 / เกณฑ์สำเร็จการศึกษา และกลุ่มที่ควรเร่งติดตาม",
      "- ไม่ต้องใช้หัวข้อ markdown ใหญ่ (#) และไม่ระบุชื่อโมเดลหรือค่าย AI",
      customNote,
    ].join("\n");

    const result = await runGeminiSingleGeneration({
      systemInstruction,
      userPrompt: `ข้อมูลสถิติภาพรวมกลุ่มวิจัย:\n${JSON.stringify(
        cohortStats,
        null,
        2
      )}\n\nกรุณาร่างบทสรุปผู้บริหารสำหรับเอกสารรายงานนี้`,
      responseMimeType: "text/plain",
      temperature: 0.3,
      maxOutputTokens: 1200,
    });

    await recordAiUsageLog({
      userId: session.id,
      feature: "REPORT_SUMMARY",
      usage: result.usage,
    });

    return NextResponse.json({
      summary: result.text,
    });
  } catch (error) {
    console.error("Generate report summary error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างบทสรุปรายงานได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
