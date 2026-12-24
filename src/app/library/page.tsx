import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { fetchUserLibraryData } from "@/lib/library-server";
import Navbar from "@/components/Navbar";
import ResearchLibraryClient from "@/components/ResearchLibraryClient";
import type { AuthUser, DegreeLevel, UserRole } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function ResearchLibraryPage(props: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

  const [dbUser, branding, sp] = await Promise.all([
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
    getSiteSettings(),
    props.searchParams,
  ]);

  if (!dbUser) redirect("/login");

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as UserRole,
    degreeLevel: (dbUser.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const libraryData = await fetchUserLibraryData({
    userId: user.id,
    role: user.role,
    degreeLevel: user.degreeLevel || "MASTER",
  });

  const initialTab = sp.tab === "shared" ? "SHARED" : "MY";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <ResearchLibraryClient
          user={user}
          initialMyItems={libraryData.myItems}
          initialSharedItems={libraryData.sharedItems}
          initialTab={initialTab}
        />
      </main>
    </div>
  );
}
