import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pruneExpiredChatMessages } from "@/lib/chat-cleanup";
import { invalidateSiteSettingsCache } from "@/lib/settings";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings, totalMessages, oldest] = await Promise.all([
    prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { chatRetentionDays: true },
    }),
    isAdvisorOrAdmin(session.role)
      ? prisma.chatMessage.count()
      : Promise.resolve(0),
    isAdvisorOrAdmin(session.role)
      ? prisma.chatMessage.findFirst({
          orderBy: { createdAt: "asc" },
          select: { createdAt: true },
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    retentionDays:
      typeof settings?.chatRetentionDays === "number"
        ? settings.chatRetentionDays
        : 30,
    totalMessages,
    oldestMessageAt: oldest ? oldest.createdAt.toISOString() : null,
  });
}

export async function PUT(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAdvisorOrAdmin(session.role)) {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบหรืออาจารย์ที่ปรึกษาหลักเท่านั้นที่สามารถตั้งค่าการลบประวัติแชตอัตโนมัติได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = Number(body.retentionDays);

    if (
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 0 ||
      parsed > 365
    ) {
      return NextResponse.json(
        { error: "กรุณาระบุจำนวนวันเป็นเลขจำนวนเต็มระหว่าง 0 ถึง 365 วัน (0 = ไม่ลบอัตโนมัติ)" },
        { status: 400 }
      );
    }

    await prisma.siteSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        chatRetentionDays: parsed,
      },
      update: {
        chatRetentionDays: parsed,
      },
    });

    invalidateSiteSettingsCache();

    // Immediately run cleanup based on the new retention window
    const { deletedCount } = await pruneExpiredChatMessages(true);
    const remainingMessages = await prisma.chatMessage.count();

    return NextResponse.json({
      retentionDays: parsed,
      deletedCount,
      remainingMessages,
    });
  } catch (error) {
    console.error("Update chat retention error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการตั้งค่าการเก็บประวัติแชตได้" },
      { status: 500 }
    );
  }
}
