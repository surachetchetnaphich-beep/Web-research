import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ messageId: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { messageId } = await context.params;
  const existing = await prisma.chatMessage.findUnique({
    where: { id: messageId },
  });

  if (!existing) {
    return NextResponse.json({ error: "ไม่พบข้อความนี้" }, { status: 404 });
  }

  if (existing.senderId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "คุณสามารถลบได้เฉพาะข้อความที่ตนเองส่งเท่านั้น" },
      { status: 403 }
    );
  }

  await prisma.chatMessage.delete({ where: { id: messageId } });
  return NextResponse.json({ success: true });
}
