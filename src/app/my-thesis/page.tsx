import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import {
  calculateAverageProgress,
  extractMilestoneState,
  extractThesisAdvisors,
  getMilestonesForDegree,
  parseChapterLinks,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import MyThesisClient from "@/components/MyThesisClient";
import type {
  AuthUser,
  DegreeLevel,
  MeetingType,
  ThesisItem,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function MyThesisPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  if (session.role !== "STUDENT") redirect("/");

  const [dbUser, branding] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.id },
      include: {
        thesis: {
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
          },
        },
      },
    }),
    getSiteSettings(),
  ]);

  if (!dbUser || !dbUser.thesis) {
    redirect("/");
  }

  const studentDegree = (dbUser.degreeLevel === "DOCTORAL"
    ? "DOCTORAL"
    : "MASTER") as DegreeLevel;

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: "STUDENT",
    degreeLevel: studentDegree,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis.id,
  };

  const mentorDirectory = await getMentorDirectory(
    branding.mentorThresholdPercent,
    studentDegree
  );

  const { thesisAdvisors: myLinks, ...myThesisRest } = dbUser.thesis;
  const myAdv = extractThesisAdvisors({
    advisor: dbUser.thesis.advisor,
    coAdvisor: dbUser.thesis.coAdvisor,
    thesisAdvisors: myLinks,
  });

  const thesis: ThesisItem = {
    ...myThesisRest,
    advisor: myAdv.advisor,
    coAdvisor: myAdv.coAdvisor,
    advisors: myAdv.advisors,
    coAdvisors: myAdv.coAdvisors,
    mentorInfo: mentorDirectory.byStudentId.get(dbUser.thesis.studentId),
    degreeLevel: (dbUser.thesis.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    milestoneState: extractMilestoneState(dbUser.thesis),
    chapterNotes: parseChapterNotes(dbUser.thesis.chapterNotes),
    chapterLinks: parseChapterLinks(dbUser.thesis.chapterLinks),
    nextMeetingAt: dbUser.thesis.nextMeetingAt
      ? dbUser.thesis.nextMeetingAt.toISOString()
      : null,
    nextMeetingType:
      (dbUser.thesis.nextMeetingType as MeetingType | null) ?? null,
    averageProgress: calculateAverageProgress(dbUser.thesis),
    lastAdvisorUpdate: dbUser.thesis.lastAdvisorUpdate.toISOString(),
    updatedAt: dbUser.thesis.updatedAt.toISOString(),
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <MyThesisClient
          initialThesis={thesis}
          allowPeerLinkSharing={branding.allowPeerLinkSharing}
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
