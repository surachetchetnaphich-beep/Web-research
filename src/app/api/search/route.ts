import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateAverageProgress,
  getDegreeMeta,
  isUserOnline,
} from "@/lib/thesis-utils";
import { getRoleLabel } from "@/lib/auth-client";
import { LIBRARY_CATEGORY_META, normalizeLibraryCategory } from "@/lib/library-utils";

export interface GlobalSearchResultItem {
  id: string;
  group:
    | "THESIS"
    | "ANNOUNCEMENT"
    | "LIBRARY"
    | "COMMENT"
    | "MEETING_NOTE"
    | "CHAT";
  title: string;
  subtitle: string;
  badge?: string;
  badgeVariant?: "sky" | "fuchsia" | "indigo" | "amber" | "emerald" | "slate";
  href: string;
}

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const dbMe = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, degreeLevel: true },
  });
  if (!dbMe) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isStudent = dbMe.role === "STUDENT";
  const myDegree = dbMe.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
  const ci = { contains: q, mode: "insensitive" as const };

  const [theses, announcements, libraryItems, comments, meetingNotes, chatUsers] =
    await Promise.all([
      // 1. Theses & Students (strictly degree-isolated for STUDENT)
      prisma.thesisProfile.findMany({
        where: {
          ...(isStudent ? { degreeLevel: myDegree } : {}),
          OR: [
            { titleTh: ci },
            { titleEn: ci },
            { researchArea: ci },
            { ideaSummary: ci },
            { methodology: ci },
            { nextAction: ci },
            { chapterNotes: ci },
            { studentNotes: ci },
            { student: { name: ci } },
            { student: { studentCode: ci } },
            { thesisAdvisors: { some: { user: { name: ci } } } },
          ],
        },
        select: {
          id: true,
          degreeLevel: true,
          titleTh: true,
          researchArea: true,
          chapter1: true,
          chapter2: true,
          chapter3: true,
          chapter4: true,
          chapter5: true,
          student: {
            select: {
              name: true,
              studentCode: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),

      // 2. Announcements & Resource URLs (strictly targetDegree-isolated for STUDENT)
      prisma.announcement.findMany({
        where: {
          ...(isStudent ? { targetDegree: { in: ["ALL", myDegree] } } : {}),
          OR: [
            { title: ci },
            { description: ci },
            { urlLabel: ci },
            { url: ci },
          ],
        },
        select: {
          id: true,
          title: true,
          description: true,
          urlLabel: true,
          targetDegree: true,
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 5,
      }),

      // 2b. Research Library (own personal items + shared items visible to cohort)
      prisma.researchLibraryItem.findMany({
        where: {
          AND: [
            {
              OR: [
                { ownerId: dbMe.id },
                isStudent
                  ? myDegree === "DOCTORAL"
                    ? { isShared: true, shareToDoctoral: true }
                    : { isShared: true, shareToMaster: true }
                  : {
                      isShared: true,
                      OR: [{ shareToMaster: true }, { shareToDoctoral: true }],
                    },
              ],
            },
            {
              OR: [
                { title: ci },
                { authorsYear: ci },
                { tags: ci },
                { summary: ci },
                { url: ci },
              ],
            },
          ],
        },
        select: {
          id: true,
          ownerId: true,
          title: true,
          authorsYear: true,
          category: true,
          tags: true,
          summary: true,
          isShared: true,
          owner: { select: { name: true } },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 6,
      }),

      // 3. Comments & Replies (strictly degree-isolated for STUDENT)
      prisma.comment.findMany({
        where: {
          ...(isStudent ? { thesis: { degreeLevel: myDegree } } : {}),
          content: ci,
        },
        select: {
          id: true,
          content: true,
          parentId: true,
          author: { select: { name: true } },
          thesis: {
            select: {
              id: true,
              degreeLevel: true,
              student: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),

      // 4. Meeting Notes (strictly degree-isolated for STUDENT)
      prisma.meetingNote.findMany({
        where: {
          ...(isStudent ? { thesis: { degreeLevel: myDegree } } : {}),
          OR: [{ summary: ci }, { nextAction: ci }],
        },
        select: {
          id: true,
          summary: true,
          snapshotAvg: true,
          thesis: {
            select: {
              id: true,
              degreeLevel: true,
              student: { select: { name: true } },
            },
          },
        },
        orderBy: { meetingDate: "desc" },
        take: 5,
      }),

      // 5. Chat Contacts (STUDENT only searches Advisors/Co-Advisors; Faculty searches Students + Faculty)
      prisma.user.findMany({
        where: {
          id: { not: dbMe.id },
          role: isStudent
            ? { in: ["ADVISOR", "CO_ADVISOR"] }
            : { in: ["STUDENT", "ADVISOR", "CO_ADVISOR"] },
          OR: [{ name: ci }, { email: ci }, { studentCode: ci }],
        },
        select: {
          id: true,
          name: true,
          role: true,
          degreeLevel: true,
          studentCode: true,
          lastActiveAt: true,
        },
        orderBy: { name: "asc" },
        take: 5,
      }),
    ]);

  const results: GlobalSearchResultItem[] = [];

  for (const t of theses) {
    const avg = calculateAverageProgress(t);
    const deg = getDegreeMeta(t.degreeLevel);
    results.push({
      id: `thesis-${t.id}`,
      group: "THESIS",
      title: `${t.student.name}${
        t.student.studentCode ? ` (${t.student.studentCode})` : ""
      }`,
      subtitle: `${t.titleTh} · ${t.researchArea}`,
      badge: isStudent ? `${avg}%` : `${deg.short} · ${avg}%`,
      badgeVariant: t.degreeLevel === "DOCTORAL" ? "fuchsia" : "sky",
      href: `/students/${t.id}`,
    });
  }

  for (const a of announcements) {
    results.push({
      id: `ann-${a.id}`,
      group: "ANNOUNCEMENT",
      title: a.title,
      subtitle: a.description || a.urlLabel || "ข่าวสารและลิงก์สำหรับนักศึกษา",
      badge:
        a.targetDegree === "DOCTORAL"
          ? "เฉพาะ ป.เอก"
          : a.targetDegree === "MASTER"
          ? "เฉพาะ ป.โท"
          : "ประกาศรวม",
      badgeVariant: "indigo",
      href: "/announcements",
    });
  }

  for (const lib of libraryItems) {
    const cat = LIBRARY_CATEGORY_META[normalizeLibraryCategory(lib.category)];
    const isMine = lib.ownerId === dbMe.id;
    results.push({
      id: `lib-${lib.id}`,
      group: "LIBRARY",
      title: lib.title,
      subtitle:
        [lib.authorsYear, lib.summary || lib.tags, `โดย ${lib.owner.name}`]
          .filter(Boolean)
          .join(" · ") || "เอกสารในห้องสมุดวิจัย",
      badge: isMine
        ? lib.isShared
          ? `${cat.short} · แชร์แล้ว`
          : `${cat.short} · ส่วนตัว`
        : `${cat.short} · ส่วนกลาง`,
      badgeVariant: lib.isShared ? "emerald" : "amber",
      href: isMine ? "/library" : "/library?tab=shared",
    });
  }

  for (const c of comments) {
    results.push({
      id: `comment-${c.id}`,
      group: "COMMENT",
      title: `${c.author.name} ${c.parentId ? "ตอบกลับใน" : "ข้อเสนอแนะถึง"} ${
        c.thesis.student.name
      }`,
      subtitle: c.content,
      badge: c.parentId ? "คำตอบกลับ" : "ข้อเสนอแนะ",
      badgeVariant: "amber",
      href: `/students/${c.thesis.id}`,
    });
  }

  for (const mn of meetingNotes) {
    results.push({
      id: `note-${mn.id}`,
      group: "MEETING_NOTE",
      title: `บันทึกการปรึกษา: ${mn.thesis.student.name}`,
      subtitle: mn.summary,
      badge: `${mn.snapshotAvg}%`,
      badgeVariant: "slate",
      href: `/students/${mn.thesis.id}`,
    });
  }

  for (const u of chatUsers) {
    const online = isUserOnline(u.lastActiveAt);
    results.push({
      id: `chat-${u.id}`,
      group: "CHAT",
      title: `แชตกับ ${u.name}`,
      subtitle: `${getRoleLabel(u.role, u.degreeLevel)}${
        u.studentCode ? ` · ${u.studentCode}` : ""
      }`,
      badge: online ? "ออนไลน์" : "ออฟไลน์",
      badgeVariant: online ? "emerald" : "slate",
      href: `/chat?peer=${u.id}`,
    });
  }

  return NextResponse.json({ results });
}
