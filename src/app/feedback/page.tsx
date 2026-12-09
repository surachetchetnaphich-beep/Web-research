import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import Navbar from "@/components/Navbar";
import FeedbackClient from "@/components/FeedbackClient";
import type {
  AuthUser,
  DegreeLevel,
  FeedbackCategory,
  FeedbackEntryItem,
  FeedbackStatus,
  FeedbackType,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

  const isAdmin = session.role === "ADMIN";

  const [dbUser, branding, rows] = await Promise.all([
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
    prisma.feedbackEntry.findMany({
      where: isAdmin ? undefined : { authorId: session.id },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            studentCode: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: isAdmin ? 300 : 50,
    }),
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

  const initialEntries: FeedbackEntryItem[] = rows.map((r) => ({
    id: r.id,
    type: (r.type === "EVALUATION" ? "EVALUATION" : "ISSUE") as FeedbackType,
    category: r.category as FeedbackCategory,
    title: r.title,
    message: r.message,
    ratingUsability: r.ratingUsability,
    ratingTracking: r.ratingTracking,
    ratingOverall: r.ratingOverall,
    isAnonymous: r.isAnonymous,
    senderRole: r.senderRole,
    degreeLevel:
      r.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : r.degreeLevel === "MASTER"
        ? "MASTER"
        : null,
    status: (r.status || "OPEN") as FeedbackStatus,
    adminReply: r.adminReply,
    repliedAt: r.repliedAt ? r.repliedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    author: r.isAnonymous ? null : r.author,
  }));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <FeedbackClient user={user} initialEntries={initialEntries} />
      </main>
    </div>
  );
}
