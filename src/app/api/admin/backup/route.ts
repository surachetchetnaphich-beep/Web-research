import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateAverageProgress,
  extractMilestoneState,
  parseChapterLinks,
  parseChapterNotes,
} from "@/lib/thesis-utils";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถสำรองข้อมูลระบบได้" },
      { status: 403 }
    );
  }

  try {
    const [
      siteSettings,
      users,
      theses,
      thesisAdvisors,
      meetingNotes,
      comments,
      announcements,
      chatMessageCount,
      aiChatMessageCount,
      feedbackEntries,
      mentorQuestions,
      mentorAnswers,
      researchLibraryItems,
      revisionTasks,
    ] = await Promise.all([
      prisma.siteSettings.findUnique({ where: { id: "default" } }),
      prisma.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          degreeLevel: true,
          studentCode: true,
          department: true,
          loginCount: true,
          lastLoginAt: true,
          lastActiveAt: true,
          pdpaAcceptedAt: true,
          pdpaVersion: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ role: "asc" }, { name: "asc" }],
      }),
      prisma.thesisProfile.findMany({
        orderBy: { createdAt: "asc" },
      }),
      prisma.thesisAdvisor.findMany({
        orderBy: { createdAt: "asc" },
      }),
      prisma.meetingNote.findMany({
        orderBy: { meetingDate: "desc" },
      }),
      prisma.comment.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.announcement.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.chatMessage.count(),
      prisma.aiChatMessage.count(),
      prisma.feedbackEntry.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.mentorQuestion.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.mentorAnswer.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.researchLibraryItem.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.revisionTask.findMany({
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const now = new Date();
    const dateStamp = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
    }).format(now);

    const payload = {
      schemaVersion: "1.0",
      exportedAt: now.toISOString(),
      exportedBy: {
        id: session.id,
        name: session.name,
        email: session.email,
      },
      summary: {
        totalUsers: users.length,
        totalTheses: theses.length,
        totalThesisAdvisorLinks: thesisAdvisors.length,
        masterTheses: theses.filter((t) => t.degreeLevel !== "DOCTORAL").length,
        doctoralTheses: theses.filter((t) => t.degreeLevel === "DOCTORAL").length,
        totalMeetingNotes: meetingNotes.length,
        totalComments: comments.length,
        totalAnnouncements: announcements.length,
        storedChatMessages: chatMessageCount,
        storedAiChatMessages: aiChatMessageCount,
        totalFeedbackEntries: feedbackEntries.length,
        totalMentorQuestions: mentorQuestions.length,
        totalMentorAnswers: mentorAnswers.length,
        totalResearchLibraryItems: researchLibraryItems.length,
        totalRevisionTasks: revisionTasks.length,
      },
      siteSettings,
      users,
      theses: theses.map((t) => ({
        ...t,
        averageProgress: calculateAverageProgress(t),
        milestoneState: extractMilestoneState(t),
        chapterNotes: parseChapterNotes(t.chapterNotes),
        chapterLinks: parseChapterLinks(t.chapterLinks),
      })),
      thesisAdvisors,
      meetingNotes,
      comments,
      announcements,
      feedbackEntries,
      mentorQuestions,
      mentorAnswers,
      researchLibraryItems,
      revisionTasks,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="thesistrack-backup-${dateStamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Admin backup export error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างไฟล์สำรองข้อมูลได้" },
      { status: 500 }
    );
  }
}
