import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ noteId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { noteId } = await context.params;
  const existing = await prisma.meetingNote.findUnique({
    where: { id: noteId },
    include: {
      thesis: {
        select: {
          advisorId: true,
          coAdvisorId: true,
          thesisAdvisors: { select: { userId: true } },
        },
      },
    },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "ไม่พบบันทึกการให้คำปรึกษานี้" },
      { status: 404 }
    );
  }

  const isSupervisedCoAdvisor =
    session.role === "CO_ADVISOR" &&
    (existing.thesis.coAdvisorId === session.id ||
      existing.thesis.advisorId === session.id ||
      existing.thesis.thesisAdvisors.some((ta) => ta.userId === session.id));

  if (
    !isAdvisorOrAdmin(session.role) &&
    !isSupervisedCoAdvisor &&
    existing.authorId !== session.id
  ) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์แก้ไขบันทึกการให้คำปรึกษานี้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const summary = String(body.summary || "").trim();
    if (!summary) {
      return NextResponse.json(
        { error: "กรุณากรอกรายละเอียดสรุปการให้คำปรึกษา" },
        { status: 400 }
      );
    }

    const nextAction =
      body.nextAction !== undefined
        ? String(body.nextAction || "").trim() || null
        : existing.nextAction;

    const meetingType =
      body.meetingType === "ONLINE" || body.meetingType === "IN_CLASS"
        ? body.meetingType
        : existing.meetingType;

    const meetingDate =
      body.meetingDate && !Number.isNaN(new Date(body.meetingDate).getTime())
        ? new Date(body.meetingDate)
        : existing.meetingDate;

    const updated = await prisma.meetingNote.update({
      where: { id: noteId },
      data: {
        summary,
        nextAction,
        meetingType,
        meetingDate,
      },
      include: {
        author: {
          select: { id: true, name: true, role: true },
        },
      },
    });

    return NextResponse.json({
      meetingNote: {
        ...updated,
        meetingType: updated.meetingType === "ONLINE" ? "ONLINE" : "IN_CLASS",
        meetingDate: updated.meetingDate.toISOString(),
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Update meeting note error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการแก้ไขได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ noteId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { noteId } = await context.params;
  const existing = await prisma.meetingNote.findUnique({
    where: { id: noteId },
    include: {
      thesis: {
        select: {
          advisorId: true,
          coAdvisorId: true,
          thesisAdvisors: { select: { userId: true } },
        },
      },
    },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "ไม่พบบันทึกการให้คำปรึกษานี้" },
      { status: 404 }
    );
  }

  const isSupervisedCoAdvisor =
    session.role === "CO_ADVISOR" &&
    (existing.thesis.coAdvisorId === session.id ||
      existing.thesis.advisorId === session.id ||
      existing.thesis.thesisAdvisors.some((ta) => ta.userId === session.id));

  if (
    !isAdvisorOrAdmin(session.role) &&
    !isSupervisedCoAdvisor &&
    existing.authorId !== session.id
  ) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ลบบันทึกการให้คำปรึกษานี้" },
      { status: 403 }
    );
  }

  await prisma.meetingNote.delete({ where: { id: noteId } });
  return NextResponse.json({ success: true });
}
