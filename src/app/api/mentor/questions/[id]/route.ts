import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import type { DegreeLevel } from "@/types/thesis";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.mentorQuestion.findUnique({
    where: { id },
    include: {
      answers: { select: { id: true, mentorId: true } },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "ไม่พบกระทู้ขอคำแนะนำนี้" },
      { status: 404 }
    );
  }

  // Only the asker student or ADMIN can pick the "Best Answer"
  if (existing.askerId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ตั้งคำถามหรือผู้ดูแลระบบเท่านั้นที่สามารถเลือกคำตอบที่เป็นประโยชน์สูงสุดได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const rawBestId =
      body.bestAnswerId === null || body.bestAnswerId === ""
        ? null
        : typeof body.bestAnswerId === "string"
        ? body.bestAnswerId.trim()
        : undefined;

    if (rawBestId === undefined) {
      return NextResponse.json(
        { error: "กรุณาระบุคำตอบที่ต้องการเลือก" },
        { status: 400 }
      );
    }

    if (
      rawBestId !== null &&
      !existing.answers.some((a) => a.id === rawBestId)
    ) {
      return NextResponse.json(
        { error: "ไม่พบคำตอบนี้ในกระทู้คำถาม" },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.mentorAnswer.updateMany({
        where: { questionId: id },
        data: { isBest: false },
      });

      if (rawBestId) {
        await tx.mentorAnswer.update({
          where: { id: rawBestId },
          data: { isBest: true },
        });
      }

      await tx.mentorQuestion.update({
        where: { id },
        data: {
          bestAnswerId: rawBestId,
          status: rawBestId ? "RESOLVED" : "OPEN",
        },
      });
    });

    const settings = await getSiteSettings();
    const degreeFilter: DegreeLevel | undefined =
      session.role === "STUDENT"
        ? existing.degreeLevel === "DOCTORAL"
          ? "DOCTORAL"
          : "MASTER"
        : undefined;
    const directory = await getMentorDirectory(
      settings.mentorThresholdPercent,
      degreeFilter
    );

    return NextResponse.json({
      success: true,
      bestAnswerId: rawBestId,
      status: rawBestId ? "RESOLVED" : "OPEN",
      mentors: directory.mentors,
    });
  } catch (error) {
    console.error("Mark best mentor answer error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกคำตอบที่เป็นประโยชน์สูงสุดได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.mentorQuestion.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "ไม่พบกระทู้ขอคำแนะนำนี้" },
      { status: 404 }
    );
  }

  if (existing.askerId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ลบกระทู้คำถามนี้" },
      { status: 403 }
    );
  }

  await prisma.mentorQuestion.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
