import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { touchUserPresence } from "@/lib/presence";
import {
  getLatestActivityTime,
  isUserOnline,
  ONLINE_WINDOW_MS,
} from "@/lib/thesis-utils";

export async function POST() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  await touchUserPresence(session.id, now);

  return NextResponse.json(
    { ok: true, timestamp: now.toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const mode = request.nextUrl.searchParams.get("mode");
  await touchUserPresence(session.id, now);

  // Lightweight summary mode for background Navbar polling (combines online count + unread chat badge)
  if (mode === "summary") {
    const onlineCutoff = new Date(now.getTime() - ONLINE_WINDOW_MS);
    const [onlineCount, unreadChatCount] = await Promise.all([
      prisma.user.count({
        where: {
          role: { in: ["ADVISOR", "CO_ADVISOR", "STUDENT"] },
          lastActiveAt: { gte: onlineCutoff },
        },
      }),
      prisma.chatMessage.count({
        where: {
          receiverId: session.id,
          readAt: null,
        },
      }),
    ]);

    return NextResponse.json(
      {
        onlineCount,
        unreadChatCount,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  // Full directory mode (loaded lazily when the user opens OnlineUsersMenu or clicks refresh)
  // Presence & recent login log is shared across Master's, Doctoral students, and Advisors/Co-Advisors
  // to encourage active participation, while ADMIN accounts are excluded from this list.
  const [users, unreadChatCount] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: { in: ["ADVISOR", "CO_ADVISOR", "STUDENT"] },
      },
      select: {
        id: true,
        name: true,
        role: true,
        degreeLevel: true,
        studentCode: true,
        avatarUrl: true,
        loginCount: true,
        lastLoginAt: true,
        lastActiveAt: true,
      },
      orderBy: [{ lastActiveAt: "desc" }, { lastLoginAt: "desc" }, { name: "asc" }],
    }),
    prisma.chatMessage.count({
      where: {
        receiverId: session.id,
        readAt: null,
      },
    }),
  ]);

  let masterTotalLogins = 0;
  let doctoralTotalLogins = 0;
  for (const u of users) {
    if (u.role !== "STUDENT") continue;
    if (u.degreeLevel === "DOCTORAL") {
      doctoralTotalLogins += u.loginCount;
    } else {
      masterTotalLogins += u.loginCount;
    }
  }

  const presence = users.map((u) => {
    const online = isUserOnline(u.lastActiveAt);
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      degreeLevel: u.degreeLevel,
      studentCode: u.studentCode,
      avatarUrl: u.avatarUrl ?? null,
      loginCount: u.role === "STUDENT" ? u.loginCount : undefined,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
      isOnline: online,
    };
  });

  // Sort: Online users first, then most recently active / logged in, then never logged in
  presence.sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    const aLatest = getLatestActivityTime(a.lastActiveAt, a.lastLoginAt);
    const bLatest = getLatestActivityTime(b.lastActiveAt, b.lastLoginAt);
    const aTime = aLatest ? new Date(aLatest).getTime() : 0;
    const bTime = bLatest ? new Date(bLatest).getTime() : 0;
    return bTime - aTime;
  });

  return NextResponse.json(
    {
      users: presence,
      onlineCount: presence.filter((u) => u.isOnline).length,
      unreadChatCount,
      cohortLoginStats: {
        masterTotalLogins,
        doctoralTotalLogins,
        combinedTotalLogins: masterTotalLogins + doctoralTotalLogins,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
