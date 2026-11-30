import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  calculateAverageProgress,
  extractMilestoneState,
} from "@/lib/thesis-utils";
import ReportPrintClient from "@/components/ReportPrintClient";
import type { MeetingType, ThesisItem } from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  if (session.role === "STUDENT") redirect("/");

  const [thesesRaw, branding] = await Promise.all([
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
      },
      orderBy: [{ student: { studentCode: "asc" } }],
    }),
    getSiteSettings(),
  ]);

  const theses: ThesisItem[] = thesesRaw.map((t) => ({
    ...t,
    milestoneState: extractMilestoneState(t),
    nextMeetingAt: t.nextMeetingAt ? t.nextMeetingAt.toISOString() : null,
    nextMeetingType: (t.nextMeetingType as MeetingType | null) ?? null,
    averageProgress: calculateAverageProgress(t),
    lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <ReportPrintClient
      branding={branding}
      theses={theses}
      generatedAt={new Date().toISOString()}
      generatedBy={session.name}
    />
  );
}
