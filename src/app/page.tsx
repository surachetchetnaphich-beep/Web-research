import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import { fetchSharedLibraryForDashboard } from "@/lib/library-server";
import {
  applyChapterLinksPrivacy,
  applyPeerLinkPrivacy,
  calculateAverageProgress,
  extractMilestoneState,
  extractThesisAdvisors,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import DashboardClient from "@/components/DashboardClient";
import type {
  AnnouncementCategory,
  AnnouncementItem,
  AuthUser,
  DegreeLevel,
  LoginActivityStats,
  MeetingType,
  TargetDegree,
  ThesisItem,
  TopActiveStudentItem,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentUser();
  if (!session) {
    redirect("/login");
  }

  const dbUser = await prisma.user.findUnique({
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
  });

  if (!dbUser) {
    redirect("/login");
  }

  const isStudent = dbUser.role === "STUDENT";
  const studentDegree = (dbUser.degreeLevel || "MASTER") as DegreeLevel;

  // Strict server-side isolation: MASTER and DOCTORAL students NEVER receive each other's personal data
  const [
    thesesRaw,
    announcementsRaw,
    branding,
    studentLoginRows,
    activeTopStudentRows,
    sharedLibraryItems,
    myRevisionTasksRaw,
  ] = await Promise.all([
    prisma.thesisProfile.findMany({
      where: isStudent ? { degreeLevel: studentDegree } : undefined,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentCode: true,
            department: true,
            avatarUrl: true,
            loginCount: true,
            lastLoginAt: true,
            lastActiveAt: true,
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
        _count: {
          select: {
            comments: true,
            meetingNotes: true,
          },
        },
      },
      orderBy: [{ student: { studentCode: "asc" } }],
    }),
    prisma.announcement.findMany({
      where: isStudent
        ? { targetDegree: { in: ["ALL", studentDegree] } }
        : undefined,
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    }),
    getSiteSettings(),
    // Aggregate numeric login counts across both Master's and Doctoral students (no PII)
    prisma.user.findMany({
      where: { role: "STUDENT" },
      select: {
        degreeLevel: true,
        loginCount: true,
      },
    }),
    // Active students (not completed/graduated) with cumulative logins > 0, strictly isolated by degree for STUDENT
    prisma.user.findMany({
      where: {
        role: "STUDENT",
        loginCount: { gt: 0 },
        ...(isStudent ? { degreeLevel: studentDegree } : {}),
        OR: [{ thesis: null }, { thesis: { status: { not: "COMPLETED" } } }],
      },
      select: {
        id: true,
        name: true,
        studentCode: true,
        degreeLevel: true,
        loginCount: true,
        lastLoginAt: true,
        lastActiveAt: true,
        thesis: {
          select: { id: true },
        },
      },
      orderBy: [
        { loginCount: "desc" },
        { lastActiveAt: "desc" },
        { lastLoginAt: "desc" },
        { name: "asc" },
      ],
    }),
    fetchSharedLibraryForDashboard({
      role: dbUser.role as AuthUser["role"],
      degreeLevel: studentDegree,
      take: 12,
    }),
    isStudent && dbUser.thesis?.id
      ? prisma.revisionTask.findMany({
          where: { thesisId: dbUser.thesis.id },
          include: {
            createdBy: { select: { id: true, name: true, role: true } },
            verifiedBy: { select: { id: true, name: true, role: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : Promise.resolve([]),
  ]);

  let masterTotalLogins = 0;
  let doctoralTotalLogins = 0;
  let masterActiveStudents = 0;
  let doctoralActiveStudents = 0;
  let masterStudentCount = 0;
  let doctoralStudentCount = 0;

  for (const row of studentLoginRows) {
    if (row.degreeLevel === "DOCTORAL") {
      doctoralStudentCount += 1;
      doctoralTotalLogins += row.loginCount;
      if (row.loginCount > 0) doctoralActiveStudents += 1;
    } else {
      masterStudentCount += 1;
      masterTotalLogins += row.loginCount;
      if (row.loginCount > 0) masterActiveStudents += 1;
    }
  }

  const mappedActiveTop: TopActiveStudentItem[] = activeTopStudentRows.map(
    (s) => ({
      id: s.id,
      name: s.name,
      studentCode: s.studentCode,
      degreeLevel: (s.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      thesisId: s.thesis?.id ?? null,
      loginCount: s.loginCount,
      lastLoginAt: s.lastLoginAt ? s.lastLoginAt.toISOString() : null,
      lastActiveAt: s.lastActiveAt ? s.lastActiveAt.toISOString() : null,
    })
  );

  const loginActivityStats: LoginActivityStats = {
    masterTotalLogins,
    doctoralTotalLogins,
    combinedTotalLogins: masterTotalLogins + doctoralTotalLogins,
    masterActiveStudents,
    doctoralActiveStudents,
    masterStudentCount,
    doctoralStudentCount,
    topStudentsAll: mappedActiveTop.slice(0, 3),
    topStudentsMaster: mappedActiveTop
      .filter((s) => s.degreeLevel === "MASTER")
      .slice(0, 3),
    topStudentsDoctoral: mappedActiveTop
      .filter((s) => s.degreeLevel === "DOCTORAL")
      .slice(0, 3),
  };

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as AuthUser["role"],
    degreeLevel: studentDegree,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const mentorDirectory = await getMentorDirectory(
    branding.mentorThresholdPercent,
    isStudent ? studentDegree : undefined
  );

  const theses: ThesisItem[] = thesesRaw.map((t) => {
    const { thesisAdvisors, ...rest } = t;
    const adv = extractThesisAdvisors({
      advisor: t.advisor,
      coAdvisor: t.coAdvisor,
      thesisAdvisors,
    });
    return {
      ...applyPeerLinkPrivacy(rest, user, branding.allowPeerLinkSharing),
      advisor: adv.advisor,
      coAdvisor: adv.coAdvisor,
      advisors: adv.advisors,
      coAdvisors: adv.coAdvisors,
      mentorInfo: mentorDirectory.byStudentId.get(t.studentId),
      degreeLevel: (t.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER") as DegreeLevel,
      student: {
        ...t.student,
        lastLoginAt: t.student.lastLoginAt
          ? t.student.lastLoginAt.toISOString()
          : null,
        lastActiveAt: t.student.lastActiveAt
          ? t.student.lastActiveAt.toISOString()
          : null,
      },
      milestoneState: extractMilestoneState(t),
      chapterNotes: parseChapterNotes(t.chapterNotes),
      chapterLinks: applyChapterLinksPrivacy(
        t.chapterLinks,
        t.studentId,
        user,
        branding.allowPeerLinkSharing
      ),
      nextMeetingAt: t.nextMeetingAt ? t.nextMeetingAt.toISOString() : null,
      nextMeetingType: (t.nextMeetingType as MeetingType | null) ?? null,
      averageProgress: calculateAverageProgress(t),
      lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      ...(isStudent && t.studentId === dbUser.id
        ? {
            revisionTasks: myRevisionTasksRaw.map((rt) => ({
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
          }
        : {}),
    };
  });

  const announcements: AnnouncementItem[] = announcementsRaw.map((a) => ({
    ...a,
    category: a.category as AnnouncementCategory,
    targetDegree: (a.targetDegree || "ALL") as TargetDegree,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <DashboardClient
          user={user}
          branding={branding}
          initialTheses={theses}
          initialAnnouncements={announcements}
          initialSharedLibrary={sharedLibraryItems}
          loginActivityStats={loginActivityStats}
        />
      </main>
    </div>
  );
}
