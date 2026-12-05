import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  calculateAverageProgress,
  extractMilestoneState,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import AdvisorPanelClient from "@/components/AdvisorPanelClient";
import type {
  AuthUser,
  DegreeLevel,
  FacultyBrief,
  ManagedUser,
  MeetingType,
  ThesisItem,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function AdvisorPage(props: {
  searchParams: Promise<{ student?: string; tab?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  if (
    session.role !== "ADMIN" &&
    session.role !== "ADVISOR" &&
    session.role !== "CO_ADVISOR"
  ) {
    redirect("/");
  }

  const searchParams = await props.searchParams;
  const isAdmin = session.role === "ADMIN";
  const isCoAdvisor = session.role === "CO_ADVISOR";

  const [dbUser, thesesRaw, advisorsRaw, coAdvisorsRaw, usersRaw, branding] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          studentCode: true,
          department: true,
        },
      }),
      prisma.thesisProfile.findMany({
        where: isCoAdvisor
          ? {
              OR: [{ coAdvisorId: session.id }, { advisorId: session.id }],
            }
          : undefined,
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
          meetingNotes: {
            include: {
              author: { select: { id: true, name: true, role: true } },
            },
            orderBy: { meetingDate: "desc" },
          },
          _count: {
            select: { comments: true, meetingNotes: true },
          },
        },
        orderBy: [{ student: { studentCode: "asc" } }],
      }),
      prisma.user.findMany({
        where: { role: "ADVISOR" },
        select: { id: true, name: true, email: true, department: true },
        orderBy: { name: "asc" },
      }),
      prisma.user.findMany({
        where: { role: "CO_ADVISOR" },
        select: { id: true, name: true, email: true, department: true },
        orderBy: { name: "asc" },
      }),
      isAdmin
        ? prisma.user.findMany({
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              degreeLevel: true,
              studentCode: true,
              department: true,
              lastLoginAt: true,
              lastActiveAt: true,
              createdAt: true,
              thesis: {
                select: { id: true, titleTh: true },
              },
              _count: {
                select: {
                  advisedTheses: true,
                  coAdvisedTheses: true,
                  comments: true,
                },
              },
            },
            orderBy: [{ role: "asc" }, { name: "asc" }],
          })
        : Promise.resolve([]),
      getSiteSettings(),
    ]);

  if (!dbUser) redirect("/login");

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as AuthUser["role"],
    studentCode: dbUser.studentCode,
    department: dbUser.department,
  };

  const theses: ThesisItem[] = thesesRaw.map((t) => ({
    ...t,
    degreeLevel: (t.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    milestoneState: extractMilestoneState(t),
    chapterNotes: parseChapterNotes(t.chapterNotes),
    nextMeetingAt: t.nextMeetingAt ? t.nextMeetingAt.toISOString() : null,
    nextMeetingType: (t.nextMeetingType as MeetingType | null) ?? null,
    averageProgress: calculateAverageProgress(t),
    lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    meetingNotes: t.meetingNotes.map((mn) => ({
      ...mn,
      meetingType: (mn.meetingType === "ONLINE"
        ? "ONLINE"
        : "IN_CLASS") as MeetingType,
      meetingDate: mn.meetingDate.toISOString(),
      createdAt: mn.createdAt.toISOString(),
    })),
  }));

  const advisors: FacultyBrief[] = advisorsRaw;
  const coAdvisors: FacultyBrief[] = coAdvisorsRaw;

  const users: ManagedUser[] = usersRaw.map((u) => ({
    ...u,
    role: u.role as ManagedUser["role"],
    degreeLevel: (u.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <AdvisorPanelClient
          currentUser={user}
          initialBranding={branding}
          initialTheses={theses}
          initialUsers={users}
          initialAdvisors={advisors}
          initialCoAdvisors={coAdvisors}
          initialSelectedThesisId={searchParams.student}
          initialTab={searchParams.tab}
        />
      </main>
    </div>
  );
}
