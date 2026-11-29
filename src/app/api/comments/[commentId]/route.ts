import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
