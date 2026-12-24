import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  applyChapterLinksPrivacy,
  calculateAverageProgress,
  extractMilestoneState,
  extractThesisAdvisors,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import StudentReportPrintClient from "@/components/StudentReportPrintClient";
import type { DegreeLevel, MeetingType, ThesisItem } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function StudentReportPage(props: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

  const { id } = await props.params;

  const [thesisRaw, branding] = await Promise.all([
    prisma.thesisProfile.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentCode: true,
            department: true,
          },
        },
        advisor: {
          select: {
            id: true,
            name: true,
            email: true,
            department: true,
          },
        },
        coAdvisor: {
          select: {
            id: true,
            name: true,
            email: true,
            department: true,
          },
        },
        thesisAdvisors: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                department: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
        meetingNotes: {
          include: {
            author: { select: { id: true, name: true, role: true } },
          },
          orderBy: { meetingDate: "desc" },
        },
        comments: {
          where: { parentId: null },
          include: {
            author: { select: { id: true, name: true, role: true } },
            replies: {
              include: {
                author: { select: { id: true, name: true, role: true } },
              },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        revisionTasks: {
          include: {
            createdBy: { select: { id: true, name: true, role: true } },
            verifiedBy: { select: { id: true, name: true, role: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    getSiteSettings(),
  ]);

  if (!thesisRaw) notFound();

  // Privacy guard: Only the thesis owner student, or faculty/admin may print this individual report
  if (session.role === "STUDENT" && thesisRaw.studentId !== session.id) {
    redirect(`/students/${id}`);
  }

  const { thesisAdvisors: rawLinks, ...thesisRest } = thesisRaw;
  const adv = extractThesisAdvisors({
    advisor: thesisRaw.advisor,
    coAdvisor: thesisRaw.coAdvisor,
    thesisAdvisors: rawLinks,
  });

  const thesis: ThesisItem = {
    ...thesisRest,
    advisor: adv.advisor,
    coAdvisor: adv.coAdvisor,
    advisors: adv.advisors,
    coAdvisors: adv.coAdvisors,
    degreeLevel: (thesisRaw.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    milestoneState: extractMilestoneState(thesisRaw),
    chapterNotes: parseChapterNotes(thesisRaw.chapterNotes),
    chapterLinks: applyChapterLinksPrivacy(
      thesisRaw.chapterLinks,
      thesisRaw.studentId,
      session,
      branding.allowPeerLinkSharing
    ),
    nextMeetingAt: thesisRaw.nextMeetingAt
      ? thesisRaw.nextMeetingAt.toISOString()
      : null,
    nextMeetingType: (thesisRaw.nextMeetingType as MeetingType | null) ?? null,
    averageProgress: calculateAverageProgress(thesisRaw),
    lastAdvisorUpdate: thesisRaw.lastAdvisorUpdate.toISOString(),
    updatedAt: thesisRaw.updatedAt.toISOString(),
    meetingNotes: thesisRaw.meetingNotes.map((mn) => ({
      ...mn,
      meetingType: (mn.meetingType === "ONLINE"
        ? "ONLINE"
        : "IN_CLASS") as MeetingType,
      meetingDate: mn.meetingDate.toISOString(),
      createdAt: mn.createdAt.toISOString(),
    })),
    comments: thesisRaw.comments.map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      replies: c.replies.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    })),
    revisionTasks: thesisRaw.revisionTasks.map((rt) => ({
      ...rt,
      status: (rt.status === "VERIFIED" || rt.status === "STUDENT_DONE"
        ? rt.status
        : "TODO") as "TODO" | "STUDENT_DONE" | "VERIFIED",
      dueDate: rt.dueDate ? rt.dueDate.toISOString() : null,
      completedAt: rt.completedAt ? rt.completedAt.toISOString() : null,
      verifiedAt: rt.verifiedAt ? rt.verifiedAt.toISOString() : null,
      createdAt: rt.createdAt.toISOString(),
      updatedAt: rt.updatedAt.toISOString(),
    })),
  };

  return (
    <StudentReportPrintClient
      branding={branding}
      thesis={thesis}
      generatedAt={new Date().toISOString()}
      isOwnerStudent={session.role === "STUDENT"}
    />
  );
}
