import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAverageProgress } from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import AdvisorPanelClient from "@/components/AdvisorPanelClient";
import type { AuthUser, ManagedUser, ThesisItem } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function AdvisorPage(props: {
  searchParams: Promise<{ student?: string; tab?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  if (session.role !== "ADVISOR") redirect("/");

  const searchParams = await props.searchParams;

  const [dbUser, thesesRaw, usersRaw] = await Promise.all([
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
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        studentCode: true,
        department: true,
        createdAt: true,
        thesis: {
          select: { id: true, titleTh: true },
        },
        _count: {
          select: {
            coAdvisedTheses: true,
            comments: true,
          },
        },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
  ]);

  if (!dbUser) redirect("/login");

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: "ADVISOR",
    studentCode: dbUser.studentCode,
    department: dbUser.department,
  };

  const theses: ThesisItem[] = thesesRaw.map((t) => ({
    ...t,
    averageProgress: calculateAverageProgress(t),
    lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    meetingNotes: t.meetingNotes.map((mn) => ({
      ...mn,
      meetingDate: mn.meetingDate.toISOString(),
      createdAt: mn.createdAt.toISOString(),
    })),
  }));

  const users: ManagedUser[] = usersRaw.map((u) => ({
    ...u,
    role: u.role as ManagedUser["role"],
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <AdvisorPanelClient
          currentUser={user}
          initialTheses={theses}
          initialUsers={users}
          initialSelectedThesisId={searchParams.student}
          initialTab={searchParams.tab}
        />
      </main>
    </div>
  );
}
