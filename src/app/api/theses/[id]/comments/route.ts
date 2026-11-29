import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const thesis = await prisma.thesisProfile.findUnique({ where: { id } });
  if (!thesis) {
    return NextResponse.json(
      { error: "ไม่พบข้อมูลวิทยานิพนธ์" },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const content = String(body.content || "").trim();
    const parentId = body.parentId ? String(body.parentId).trim() : null;

    if (!content) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อความ" },
        { status: 400 }
      );
    }

    const isFacultyOrAdmin =
      session.role === "ADMIN" ||
      session.role === "ADVISOR" ||
      session.role === "CO_ADVISOR";

    // Student can ONLY reply to an existing comment on THEIR OWN thesis
    if (!isFacultyOrAdmin) {
      if (session.role !== "STUDENT" || thesis.studentId !== session.id) {
        return NextResponse.json(
          { error: "คุณสามารถตอบกลับได้เฉพาะข้อเสนอแนะในวิทยานิพนธ์ของตนเองเท่านั้น" },
          { status: 403 }
        );
      }
      if (!parentId) {
        return NextResponse.json(
          { error: "นักศึกษาสามารถตอบกลับใต้ข้อเสนอแนะของอาจารย์ได้เท่านั้น" },
          { status: 403 }
        );
      }
    }

    if (parentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: parentId },
      });
      if (!parent || parent.thesisId !== id) {
        return NextResponse.json(
          { error: "ไม่พบข้อเสนอแนะต้นทางที่ต้องการตอบกลับ" },
          { status: 404 }
        );
      }
    }

    const category = parentId
      ? "REPLY"
      : String(body.category || "FEEDBACK");

    const comment = await prisma.comment.create({
      data: {
        thesisId: id,
        authorId: session.id,
        parentId,
        content,
        category,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        replies: {
          include: {
            author: {
              select: {
                id: true,
                name: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกข้อความได้" },
      { status: 500 }
    );
  }
}
