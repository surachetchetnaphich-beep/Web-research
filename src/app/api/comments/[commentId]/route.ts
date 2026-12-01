import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_CATEGORIES = ["FEEDBACK", "SUGGESTION", "QUESTION"];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { commentId } = await context.params;
  const existing = await prisma.comment.findUnique({
    where: { id: commentId },
  });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบข้อเสนอแนะ" }, { status: 404 });
  }

  // Author (advisor, co-advisor, admin, or student) can edit their own comment/reply; Admin can also moderate
  if (existing.authorId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "คุณสามารถแก้ไขได้เฉพาะข้อความของตนเองเท่านั้น" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const content = String(body.content || "").trim();
    if (!content) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อความ" },
        { status: 400 }
      );
    }

    const updateData: { content: string; category?: string } = { content };

    // Top-level comments can optionally update category
    if (
      !existing.parentId &&
      typeof body.category === "string" &&
      VALID_CATEGORIES.includes(body.category)
    ) {
      updateData.category = body.category;
    }

    const comment = await prisma.comment.update({
      where: { id: commentId },
      data: updateData,
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({ comment });
  } catch (error) {
    console.error("Update comment error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการแก้ไขได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { commentId } = await context.params;
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment) {
    return NextResponse.json({ error: "ไม่พบข้อเสนอแนะ" }, { status: 404 });
  }

  if (!isAdvisorOrAdmin(session.role) && comment.authorId !== session.id) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ลบข้อเสนอแนะนี้" },
      { status: 403 }
    );
  }

  await prisma.comment.delete({ where: { id: commentId } });
  return NextResponse.json({ success: true });
}
