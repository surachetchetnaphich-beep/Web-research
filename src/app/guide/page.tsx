import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import Navbar from "@/components/Navbar";
import StudentGuideClient from "@/components/StudentGuideClient";
import type { AuthUser, DegreeLevel } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function StudentGuidePage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

  const [dbUser, branding] = await Promise.all([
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
  ]);

  if (!dbUser) redirect("/login");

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

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 print:bg-white">
      <div className="print:hidden">
        <Navbar user={user} branding={branding} />
      </div>
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print:p-0 print:max-w-none">
        <StudentGuideClient branding={branding} userRole={user.role} />
      </main>
    </div>
  );
}
