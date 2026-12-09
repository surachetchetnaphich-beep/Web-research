import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pruneExpiredChatMessages } from "@/lib/chat-cleanup";
import { touchUserPresence } from "@/lib/presence";
import { isUserOnline } from "@/lib/thesis-utils";
import type { ChatContactItem, DegreeLevel, UserRole } from "@/types/thesis";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  await touchUserPresence(session.id, now);
  const [pruneResult, me] = await Promise.all([
    pruneExpiredChatMessages(false),
    prisma.user.findUniqueOrThrow({
      where: { id: session.id },
      select: {
        id: true,
        role: true,
        degreeLevel: true,
        thesis: {
          select: {
            id: true,
            advisorId: true,
            coAdvisorId: true,
            thesisAdvisors: {
              select: { userId: true, role: true },
            },
          },
        },
      },
    }),
  ]);

  const isStudent = me.role === "STUDENT";

  // Fetch all messages involving the current user (for unread counts, last message previews, and admin threads)
  const myMessages = await prisma.chatMessage.findMany({
    where: {
      OR: [{ senderId: me.id }, { receiverId: me.id }],
    },
    select: {
      id: true,
      senderId: true,
      receiverId: true,
      content: true,
      attachmentUrl: true,
      readAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });

  const unreadByPeer = new Map<string, number>();
  const lastMessageByPeer = new Map<
    string,
    {
      id: string;
      content: string;
      hasAttachment: boolean;
      createdAt: string;
      isMine: boolean;
    }
  >();
  const messagedAdminIds = new Set<string>();

  for (const m of myMessages) {
    const peerId = m.senderId === me.id ? m.receiverId : m.senderId;
    if (!lastMessageByPeer.has(peerId)) {
      lastMessageByPeer.set(peerId, {
        id: m.id,
        content: m.content,
        hasAttachment: Boolean(m.attachmentUrl),
        createdAt: m.createdAt.toISOString(),
        isMine: m.senderId === me.id,
      });
    }
    if (m.receiverId === me.id && !m.readAt) {
      unreadByPeer.set(peerId, (unreadByPeer.get(peerId) || 0) + 1);
    }
    if (isStudent) {
      messagedAdminIds.add(peerId);
    }
  }

  // Contact list rules:
  // - STUDENT sees all ADVISOR and CO_ADVISOR (plus any ADMIN they've already messaged with); NEVER other students
  // - ADVISOR / CO_ADVISOR / ADMIN see all STUDENT (Master's & Doctoral) + other ADVISOR / CO_ADVISOR
  const rawContacts = await prisma.user.findMany({
    where: isStudent
      ? {
          id: { not: me.id },
          OR: [
            { role: { in: ["ADVISOR", "CO_ADVISOR"] } },
            ...(messagedAdminIds.size > 0
              ? [{ id: { in: Array.from(messagedAdminIds) }, role: "ADMIN" }]
              : []),
          ],
        }
      : {
          id: { not: me.id },
          role: { in: ["STUDENT", "ADVISOR", "CO_ADVISOR"] },
        },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      degreeLevel: true,
      studentCode: true,
      department: true,
      avatarUrl: true,
      lastActiveAt: true,
      lastLoginAt: true,
      thesis: {
        select: {
          id: true,
          titleTh: true,
          advisorId: true,
          coAdvisorId: true,
          thesisAdvisors: {
            select: { userId: true, role: true },
          },
        },
      },
    },
    orderBy: [{ name: "asc" }],
  });

  const contacts: ChatContactItem[] = rawContacts.map((u) => {
    let relationLabel: string | null = null;
    if (isStudent) {
      const myLink = me.thesis?.thesisAdvisors?.find((ta) => ta.userId === u.id);
      if (myLink?.role === "MAIN" || me.thesis?.advisorId === u.id) {
        relationLabel = "อาจารย์ที่ปรึกษาหลัก";
      } else if (myLink?.role === "CO" || me.thesis?.coAdvisorId === u.id) {
        relationLabel = "อาจารย์ที่ปรึกษาร่วม";
      } else if (u.role === "ADVISOR") {
        relationLabel = "อาจารย์ในกลุ่มวิจัย";
      } else if (u.role === "CO_ADVISOR") {
        relationLabel = "อาจารย์ที่ปรึกษาร่วม";
      }
    } else if (u.role === "STUDENT") {
      const studentLink = u.thesis?.thesisAdvisors?.find(
        (ta) => ta.userId === me.id
      );
      if (studentLink?.role === "MAIN" || u.thesis?.advisorId === me.id) {
        relationLabel = "ในความดูแล (ที่ปรึกษาหลัก)";
      } else if (studentLink?.role === "CO" || u.thesis?.coAdvisorId === me.id) {
        relationLabel = "ในความดูแล (ที่ปรึกษาร่วม)";
      }
    }

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as UserRole,
      degreeLevel: (u.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      studentCode: u.studentCode,
      department: u.department,
      avatarUrl: u.avatarUrl ?? null,
      thesisId: u.thesis?.id ?? null,
      thesisTitle: u.thesis?.titleTh ?? null,
      relationLabel,
      isOnline: isUserOnline(u.lastActiveAt),
      lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      unreadCount: unreadByPeer.get(u.id) || 0,
      lastMessage: lastMessageByPeer.get(u.id) || null,
    };
  });

  // Sort: Unread first -> most recent message -> own advisor / advised student -> online -> alphabetical
  contacts.sort((a, b) => {
    if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;

    const aMsgTime = a.lastMessage
      ? new Date(a.lastMessage.createdAt).getTime()
      : 0;
    const bMsgTime = b.lastMessage
      ? new Date(b.lastMessage.createdAt).getTime()
      : 0;
    if (aMsgTime !== bMsgTime) return bMsgTime - aMsgTime;

    const aPriority =
      a.relationLabel?.includes("ที่ปรึกษาหลัก") ||
      a.relationLabel?.includes("ในความดูแล")
        ? 2
        : a.relationLabel?.includes("ที่ปรึกษาร่วม")
        ? 1
        : 0;
    const bPriority =
      b.relationLabel?.includes("ที่ปรึกษาหลัก") ||
      b.relationLabel?.includes("ในความดูแล")
        ? 2
        : b.relationLabel?.includes("ที่ปรึกษาร่วม")
        ? 1
        : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;

    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return a.name.localeCompare(b.name, "th");
  });

  const totalUnread = contacts.reduce((sum, c) => sum + c.unreadCount, 0);

  return NextResponse.json({
    contacts,
    totalUnread,
    retentionDays: pruneResult.retentionDays,
  });
}
