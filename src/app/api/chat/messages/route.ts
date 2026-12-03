import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canUsersChat, pruneExpiredChatMessages } from "@/lib/chat-cleanup";
import { isUserOnline, normalizeSafeHttpUrl } from "@/lib/thesis-utils";

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const peerId = request.nextUrl.searchParams.get("peerId")?.trim();
  if (!peerId) {
    return NextResponse.json(
      { error: "กรุณาระบุผู้สนทนา (peerId)" },
      { status: 400 }
    );
  }
  if (peerId === session.id) {
    return NextResponse.json(
      { error: "ไม่สามารถเปิดห้องสนทนากับตนเองได้" },
      { status: 400 }
    );
  }

  const [pruneResult, peer] = await Promise.all([
    pruneExpiredChatMessages(false),
    prisma.user.findUnique({
      where: { id: peerId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        degreeLevel: true,
        studentCode: true,
        department: true,
        lastActiveAt: true,
        lastLoginAt: true,
        thesis: {
          select: { id: true, titleTh: true },
        },
      },
    }),
  ]);

  if (!peer) {
    return NextResponse.json({ error: "ไม่พบผู้ใช้งานนี้" }, { status: 404 });
  }

  if (!canUsersChat(session.role, peer.role)) {
    return NextResponse.json(
      { error: "นักศึกษาสามารถสนทนากับอาจารย์เท่านั้น" },
      { status: 403 }
    );
  }

  const now = new Date();
  // Mark incoming messages from this peer as read + refresh current user's online timestamp
  await Promise.all([
    prisma.chatMessage.updateMany({
      where: {
        senderId: peer.id,
        receiverId: session.id,
        readAt: null,
      },
      data: { readAt: now },
    }),
    prisma.user
      .update({
        where: { id: session.id },
        data: { lastActiveAt: now },
      })
      .catch(() => {}),
  ]);

  const messagesRaw = await prisma.chatMessage.findMany({
    where: {
      OR: [
        { senderId: session.id, receiverId: peer.id },
        { senderId: peer.id, receiverId: session.id },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 300,
  });

  return NextResponse.json({
    peer: {
      id: peer.id,
      name: peer.name,
      email: peer.email,
      role: peer.role,
      degreeLevel: peer.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER",
      studentCode: peer.studentCode,
      department: peer.department,
      thesisId: peer.thesis?.id ?? null,
      thesisTitle: peer.thesis?.titleTh ?? null,
      isOnline: isUserOnline(peer.lastActiveAt),
      lastActiveAt: peer.lastActiveAt ? peer.lastActiveAt.toISOString() : null,
      lastLoginAt: peer.lastLoginAt ? peer.lastLoginAt.toISOString() : null,
    },
    messages: messagesRaw.map((m) => ({
      id: m.id,
      senderId: m.senderId,
      receiverId: m.receiverId,
      content: m.content,
      attachmentUrl: m.attachmentUrl,
      attachmentLabel: m.attachmentLabel,
      readAt: m.readAt ? m.readAt.toISOString() : null,
      createdAt: m.createdAt.toISOString(),
    })),
    retentionDays: pruneResult.retentionDays,
  });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const receiverId = String(body.receiverId || "").trim();
    const content = String(body.content || "").trim().slice(0, 4000);
    const rawUrl = String(body.attachmentUrl || "").trim();
    const rawLabel = String(body.attachmentLabel || "").trim().slice(0, 120);

    if (!receiverId || receiverId === session.id) {
      return NextResponse.json(
        { error: "กรุณาเลือกผู้รับข้อความที่ถูกต้อง" },
        { status: 400 }
      );
    }

    const receiver = await prisma.user.findUnique({
      where: { id: receiverId },
      select: { id: true, role: true },
    });
    if (!receiver) {
      return NextResponse.json({ error: "ไม่พบผู้รับข้อความ" }, { status: 404 });
    }

    if (!canUsersChat(session.role, receiver.role)) {
      return NextResponse.json(
        { error: "นักศึกษาสามารถส่งข้อความถึงอาจารย์เท่านั้น" },
        { status: 403 }
      );
    }

    // Link-only document attachment validation (no file uploads)
    const { url: attachmentUrl, error: urlError } = normalizeSafeHttpUrl(rawUrl);
    if (urlError) {
      return NextResponse.json({ error: urlError }, { status: 400 });
    }

    if (!content && !attachmentUrl) {
      return NextResponse.json(
        { error: "กรุณาพิมพ์ข้อความหรือแนบลิงก์เอกสารอย่างน้อย 1 อย่าง" },
        { status: 400 }
      );
    }

    const now = new Date();
    const [created] = await Promise.all([
      prisma.chatMessage.create({
        data: {
          senderId: session.id,
          receiverId: receiver.id,
          content,
          attachmentUrl,
          attachmentLabel: attachmentUrl ? rawLabel || null : null,
        },
      }),
      prisma.user
        .update({
          where: { id: session.id },
          data: { lastActiveAt: now },
        })
        .catch(() => {}),
    ]);

    return NextResponse.json(
      {
        message: {
          id: created.id,
          senderId: created.senderId,
          receiverId: created.receiverId,
          content: created.content,
          attachmentUrl: created.attachmentUrl,
          attachmentLabel: created.attachmentLabel,
          readAt: null,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Send chat message error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถส่งข้อความได้" },
      { status: 500 }
    );
  }
}
