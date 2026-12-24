import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getGeminiConfig } from "@/lib/ai-agent";
import Navbar from "@/components/Navbar";
import ChatClient from "@/components/ChatClient";
import type { AuthUser, DegreeLevel } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function ChatPage(props: {
  searchParams: Promise<{ peer?: string; prompt?: string }>;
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
    role: dbUser.role as AuthUser["role"],
    degreeLevel: (dbUser.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const gemini = getGeminiConfig();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <ChatClient
          user={user}
          initialPeerId={sp.peer || null}
          initialAiPrompt={sp.prompt || null}
          initialRetentionDays={branding.chatRetentionDays ?? 30}
          initialAiEnabled={branding.aiAgentEnabled}
          initialAiDailyLimit={branding.aiAgentDailyLimit}
          initialAiConfigured={gemini.configured}
        />
      </main>
    </div>
  );
}
