import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import {
  applyChapterLinksPrivacy,
  applyPeerLinkPrivacy,
  calculateAverageProgress,
  extractMilestoneState,
  extractThesisAdvisors,
  getMilestonesForDegree,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import StudentDetailClient from "@/components/StudentDetailClient";
import type {
  AuthUser,
  DegreeLevel,
  MeetingType,
  ThesisItem,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

  const { id } = await props.params;

  const [dbUser, thesisRaw, branding] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        degreeLevel: true,
        studentCode: true,
        department: true,
        avatarUrl: true,
        thesis: { select: { id: true } },
      },
    }),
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
            avatarUrl: true,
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

  if (!dbUser) redirect("/login");
  if (!thesisRaw) notFound();

  // Strict server-side isolation: MASTER cannot view DOCTORAL student page and vice versa
  if (
    dbUser.role === "STUDENT" &&
    thesisRaw.degreeLevel !== (dbUser.degreeLevel || "MASTER")
  ) {
    redirect("/");
  }

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as AuthUser["role"],
    degreeLevel: (dbUser.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const thesisDegree: DegreeLevel =
    thesisRaw.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
  const mentorDirectory = await getMentorDirectory(
    branding.mentorThresholdPercent,
    thesisDegree
  );

  const { thesisAdvisors: rawLinks, ...thesisRest } = thesisRaw;
  const adv = extractThesisAdvisors({
    advisor: thesisRaw.advisor,
    coAdvisor: thesisRaw.coAdvisor,
    thesisAdvisors: rawLinks,
  });

  const thesis: ThesisItem = {
    ...applyPeerLinkPrivacy(thesisRest, user, branding.allowPeerLinkSharing),
    advisor: adv.advisor,
    coAdvisor: adv.coAdvisor,
    advisors: adv.advisors,
    coAdvisors: adv.coAdvisors,
    mentorInfo: mentorDirectory.byStudentId.get(thesisRaw.studentId),
    degreeLevel: (thesisRaw.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    milestoneState: extractMilestoneState(thesisRaw),
    chapterNotes: parseChapterNotes(thesisRaw.chapterNotes),
    chapterLinks: applyChapterLinksPrivacy(
      thesisRaw.chapterLinks,
      thesisRaw.studentId,
      user,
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
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <StudentDetailClient
          user={user}
          initialThesis={thesis}
          milestoneDefinitions={getMilestonesForDegree(
            thesis.degreeLevel,
            branding.milestoneDefinitions,
            branding.doctoralMilestoneDefinitions
          )}
        />
      </main>
    </div>
  );
}
