import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getGeminiConfig } from "@/lib/ai-agent";
import {
  applyChapterLinksPrivacy,
  calculateAverageProgress,
  extractMilestoneState,
  extractThesisAdvisors,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import ReportPrintClient from "@/components/ReportPrintClient";
import type { DegreeLevel, MeetingType, ThesisItem } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function ReportPage(props: {
  searchParams: Promise<{ degree?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  if (session.role === "STUDENT") redirect("/");

  const sp = await props.searchParams;
  const degreeFilter =
    sp.degree === "MASTER" || sp.degree === "DOCTORAL" ? sp.degree : undefined;

  const [thesesRaw, branding] = await Promise.all([
    prisma.thesisProfile.findMany({
      where: degreeFilter ? { degreeLevel: degreeFilter } : undefined,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentCode: true,
            department: true,
            loginCount: true,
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
          select: { comments: true, meetingNotes: true },
        },
      },
      orderBy: [{ student: { studentCode: "asc" } }],
    }),
    getSiteSettings(),
  ]);

  const theses: ThesisItem[] = thesesRaw.map((t) => {
    const { thesisAdvisors, ...rest } = t;
    const adv = extractThesisAdvisors({
      advisor: t.advisor,
      coAdvisor: t.coAdvisor,
      thesisAdvisors,
    });
    return {
      ...rest,
      advisor: adv.advisor,
      coAdvisor: adv.coAdvisor,
      advisors: adv.advisors,
      coAdvisors: adv.coAdvisors,
      degreeLevel: (t.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      milestoneState: extractMilestoneState(t),
      chapterNotes: parseChapterNotes(t.chapterNotes),
      chapterLinks: applyChapterLinksPrivacy(
        t.chapterLinks,
        t.studentId,
        session,
        branding.allowPeerLinkSharing
      ),
      nextMeetingAt: t.nextMeetingAt ? t.nextMeetingAt.toISOString() : null,
      nextMeetingType: (t.nextMeetingType as MeetingType | null) ?? null,
      averageProgress: calculateAverageProgress(t),
      lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  });

  const aiAvailable =
    branding.aiAgentEnabled && getGeminiConfig().configured;

  return (
    <ReportPrintClient
      branding={branding}
      theses={theses}
      degreeFilter={degreeFilter}
      generatedAt={new Date().toISOString()}
      generatedBy={session.name}
      aiAvailable={aiAvailable}
    />
  );
}
