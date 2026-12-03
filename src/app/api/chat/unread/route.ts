import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ unreadCount: 0 }, { status: 401 });
  }

  const unreadCount = await prisma.chatMessage.count({
    where: {
      receiverId: session.id,
      readAt: null,
    },
  });

  return NextResponse.json({ unreadCount });
}
