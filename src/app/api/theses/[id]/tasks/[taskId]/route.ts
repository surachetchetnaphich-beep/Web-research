import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const VALID_CHAPTERS = [
  "GENERAL",
  "chapter1",
  "chapter2",
  "chapter3",
  "chapter4",
  "chapter5",
];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; taskId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, taskId } = await context.params;
  const existing = await prisma.revisionTask.findFirst({
    where: { id: taskId, thesisId: id },
    include: {
      thesis: {
        select: {
          studentId: true,
          advisorId: true,
          coAdvisorId: true,
          thesisAdvisors: { select: { userId: true } },
        },
      },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการแก้ไขนี้" }, { status: 404 });
  }

  const isOwnerStudent =
    session.role === "STUDENT" && existing.thesis.studentId === session.id;
  const isFacultyManager =
    session.role === "ADMIN" ||
    session.role === "ADVISOR" ||
    (session.role === "CO_ADVISOR" &&
      (existing.thesis.coAdvisorId === session.id ||
        existing.thesis.advisorId === session.id ||
        existing.thesis.thesisAdvisors.some((ta) => ta.userId === session.id)));

  if (!isOwnerStudent && !isFacultyManager) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ปรับปรุงรายการแก้ไขนี้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const now = new Date();

    let nextStatus = existing.status;
    let nextCompletedAt = existing.completedAt;
    let nextVerifiedById = existing.verifiedById;
    let nextVerifiedAt = existing.verifiedAt;

    if (typeof body.status === "string") {
      const requested = body.status;
      if (isOwnerStudent && !isFacultyManager) {
        // Student can only toggle between TODO and STUDENT_DONE (cannot self-verify)
        if (existing.status === "VERIFIED") {
          return NextResponse.json(
            { error: "รายการนี้ได้รับการตรวจรับรองจากอาจารย์แล้ว" },
            { status: 403 }
          );
        }
        if (requested === "STUDENT_DONE") {
          nextStatus = "STUDENT_DONE";
          nextCompletedAt = now;
        } else if (requested === "TODO") {
          nextStatus = "TODO";
          nextCompletedAt = null;
        } else {
          return NextResponse.json(
            { error: "เฉพาะอาจารย์ที่ปรึกษาเท่านั้นที่สามารถกดตรวจรับรองได้" },
            { status: 403 }
          );
        }
      } else if (isFacultyManager) {
        if (requested === "VERIFIED") {
          nextStatus = "VERIFIED";
          nextCompletedAt = existing.completedAt || now;
          nextVerifiedById = session.id;
          nextVerifiedAt = now;
        } else if (requested === "STUDENT_DONE") {
          nextStatus = "STUDENT_DONE";
          nextCompletedAt = existing.completedAt || now;
          nextVerifiedById = null;
          nextVerifiedAt = null;
        } else if (requested === "TODO") {
          nextStatus = "TODO";
          nextCompletedAt = null;
          nextVerifiedById = null;
          nextVerifiedAt = null;
        }
      }
    }

    const canEditContent =
      isFacultyManager || existing.createdById === session.id;

    const nextTitle =
      canEditContent && typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 240)
        : existing.title;
    const nextNote =
      canEditContent && typeof body.note === "string"
        ? body.note.trim().slice(0, 1000)
        : existing.note;
    const nextChapter =
      canEditContent &&
      typeof body.chapter === "string" &&
      VALID_CHAPTERS.includes(body.chapter)
        ? body.chapter
        : existing.chapter;

    let nextDueDate = existing.dueDate;
    if (canEditContent && "dueDate" in body) {
      if (!body.dueDate) {
        nextDueDate = null;
      } else {
        const parsed = new Date(String(body.dueDate));
        if (!Number.isNaN(parsed.getTime())) {
          nextDueDate = parsed;
        }
      }
    }

    const updated = await prisma.revisionTask.update({
      where: { id: existing.id },
      data: {
        title: nextTitle,
        note: nextNote,
        chapter: nextChapter,
        dueDate: nextDueDate,
        status: nextStatus,
        completedAt: nextCompletedAt,
        verifiedById: nextVerifiedById,
        verifiedAt: nextVerifiedAt,
      },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        verifiedBy: { select: { id: true, name: true, role: true } },
      },
    });

    return NextResponse.json({
      task: {
        id: updated.id,
        thesisId: updated.thesisId,
        chapter: updated.chapter,
        title: updated.title,
        note: updated.note,
        status: updated.status,
        dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
        completedAt: updated.completedAt
          ? updated.completedAt.toISOString()
          : null,
        verifiedAt: updated.verifiedAt
          ? updated.verifiedAt.toISOString()
          : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
        createdBy: updated.createdBy,
        verifiedBy: updated.verifiedBy,
      },
    });
  } catch (error) {
    console.error("Update revision task error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตรายการแก้ไขได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; taskId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, taskId } = await context.params;
  const existing = await prisma.revisionTask.findFirst({
    where: { id: taskId, thesisId: id },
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
    return NextResponse.json({ error: "ไม่พบรายการแก้ไขนี้" }, { status: 404 });
  }

  const isCreator = existing.createdById === session.id;
  const isFacultyManager =
    session.role === "ADMIN" ||
    session.role === "ADVISOR" ||
    (session.role === "CO_ADVISOR" &&
      (existing.thesis.coAdvisorId === session.id ||
        existing.thesis.advisorId === session.id ||
        existing.thesis.thesisAdvisors.some((ta) => ta.userId === session.id)));

  if (!isCreator && !isFacultyManager) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ลบรายการแก้ไขนี้" },
      { status: 403 }
    );
  }

  await prisma.revisionTask.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true, deletedId: existing.id });
}
