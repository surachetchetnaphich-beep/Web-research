import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import Navbar from "@/components/Navbar";
import AnnouncementsClient from "@/components/AnnouncementsClient";
import type {
  AnnouncementCategory,
  AnnouncementItem,
  AuthUser,
  DegreeLevel,
  TargetDegree,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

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

  if (!dbUser) redirect("/login");

  const isStudent = dbUser.role === "STUDENT";
  const studentDegree = (dbUser.degreeLevel === "DOCTORAL"
    ? "DOCTORAL"
    : "MASTER") as DegreeLevel;

  const [rawItems, branding] = await Promise.all([
    prisma.announcement.findMany({
      where: isStudent
        ? { targetDegree: { in: ["ALL", studentDegree] } }
        : undefined,
      include: {
        author: {
          select: { id: true, name: true, role: true },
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
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const announcements: AnnouncementItem[] = rawItems.map((a) => ({
    ...a,
    category: a.category as AnnouncementCategory,
    targetDegree: (a.targetDegree || "ALL") as TargetDegree,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <AnnouncementsClient user={user} initialAnnouncements={announcements} />
      </main>
    </div>
  );
}
