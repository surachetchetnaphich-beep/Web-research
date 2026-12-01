import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  applyPeerLinkPrivacy,
  calculateAverageProgress,
  extractMilestoneState,
} from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import DashboardClient from "@/components/DashboardClient";
import type {
  AnnouncementCategory,
  AnnouncementItem,
  AuthUser,
  DegreeLevel,
  MeetingType,
  TargetDegree,
  ThesisItem,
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
      thesis: { select: { id: true } },
    },
  });

  if (!dbUser) {
    redirect("/login");
  }

  const isStudent = dbUser.role === "STUDENT";
  const studentDegree = (dbUser.degreeLevel || "MASTER") as DegreeLevel;

  // Strict server-side isolation: MASTER and DOCTORAL students NEVER receive each other's data
  const [thesesRaw, announcementsRaw, branding] = await Promise.all([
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
  ]);

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as AuthUser["role"],
    degreeLevel: studentDegree,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const theses: ThesisItem[] = thesesRaw.map((t) => ({
    ...applyPeerLinkPrivacy(t, user, branding.allowPeerLinkSharing),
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
    nextMeetingAt: t.nextMeetingAt ? t.nextMeetingAt.toISOString() : null,
    nextMeetingType: (t.nextMeetingType as MeetingType | null) ?? null,
    averageProgress: calculateAverageProgress(t),
    lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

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
        />
      </main>
    </div>
  );
}
