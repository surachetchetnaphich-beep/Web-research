import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import { calculateAverageProgress } from "@/lib/thesis-utils";
import type { DegreeLevel, MentorAnswerItem } from "@/types/thesis";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "STUDENT") {
    return NextResponse.json(
      { error: "เฉพาะนักศึกษาที่ได้รับเครื่องหมาย Mentor เท่านั้นที่สามารถตอบในช่องทางนี้ได้" },
      { status: 403 }
    );
  }

  const { id: questionId } = await context.params;

  try {
    const [settings, question, myUser] = await Promise.all([
      getSiteSettings(),
      prisma.mentorQuestion.findUnique({ where: { id: questionId } }),
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          id: true,
          name: true,
          studentCode: true,
          degreeLevel: true,
          thesis: {
            select: {
              id: true,
              degreeLevel: true,
              chapter1: true,
              chapter2: true,
              chapter3: true,
              chapter4: true,
              chapter5: true,
            },
          },
        },
      }),
    ]);

    if (!question) {
      return NextResponse.json(
        { error: "ไม่พบคำถามขอคำแนะนำนี้" },
        { status: 404 }
      );
    }
    if (!myUser || !myUser.thesis) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลวิทยานิพนธ์ของคุณ" },
        { status: 404 }
      );
    }

    const threshold = settings.mentorThresholdPercent;
    const myAvg = calculateAverageProgress(myUser.thesis);
    const myDegree: DegreeLevel =
      myUser.thesis.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";

    if (myDegree !== question.degreeLevel) {
      return NextResponse.json(
        { error: "คุณสามารถให้คำแนะนำเฉพาะนักศึกษาในระดับหลักสูตรเดียวกันเท่านั้น" },
        { status: 403 }
      );
    }

    if (myAvg < threshold) {
      return NextResponse.json(
        {
          error: `ต้องมีความคืบหน้าอย่างน้อย ${threshold}% จึงจะได้รับสิทธิ์ Mentor เพื่อตอบให้คำแนะนำได้ (ปัจจุบัน ${myAvg}%)`,
        },
        { status: 403 }
      );
    }

    if (question.askerId === session.id) {
      return NextResponse.json(
        { error: "ไม่สามารถตอบคำถามของตนเองได้" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const content = String(body.content || "").trim().slice(0, 4000);
    if (!content) {
      return NextResponse.json(
        { error: "กรุณากรอกคำแนะนำการวิจัยก่อนส่ง" },
        { status: 400 }
      );
    }

    const created = await prisma.mentorAnswer.create({
      data: {
        questionId,
        mentorId: session.id,
        content,
      },
    });

    const directory = await getMentorDirectory(threshold, myDegree);
    const mInfo = directory.byStudentId.get(session.id);

    const answer: MentorAnswerItem = {
      id: created.id,
      questionId: created.questionId,
      mentorId: created.mentorId,
      content: created.content,
      isBest: created.isBest,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      mentor: {
        id: myUser.id,
        name: myUser.name,
        studentCode: myUser.studentCode,
        degreeLevel: myDegree,
        thesisId: myUser.thesis.id,
        averageProgress: myAvg,
        isMentor: true,
        isBestMentor: mInfo?.isBestMentor ?? false,
        bestAnswerCount: mInfo?.bestAnswerCount ?? 0,
      },
    };

    return NextResponse.json({ answer }, { status: 201 });
  } catch (error) {
    console.error("Create mentor answer error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถส่งคำแนะนำได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: questionId } = await context.params;
  const answerId = request.nextUrl.searchParams.get("answerId")?.trim();
  if (!answerId) {
    return NextResponse.json({ error: "Missing answerId" }, { status: 400 });
  }

  const existing = await prisma.mentorAnswer.findUnique({
    where: { id: answerId },
  });
  if (!existing || existing.questionId !== questionId) {
    return NextResponse.json({ error: "ไม่พบคำตอบนี้" }, { status: 404 });
  }

  if (existing.mentorId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "คุณสามารถลบได้เฉพาะคำแนะนำของตนเองเท่านั้น" },
      { status: 403 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.mentorAnswer.delete({ where: { id: answerId } });
    if (existing.isBest) {
      await tx.mentorQuestion.update({
        where: { id: questionId },
        data: { bestAnswerId: null, status: "OPEN" },
      });
    }
  });

  return NextResponse.json({ success: true });
}
