import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getStartOfBangkokDay } from "@/lib/ai-agent";
import { PDPA_POLICY_VERSION } from "@/lib/pdpa";
import {
  applyChapterLinksPrivacy,
  calculateAverageProgress,
  extractMilestoneState,
  extractThesisAdvisors,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import AdvisorPanelClient from "@/components/AdvisorPanelClient";
import type {
  AdminInsights,
  AiTokenBucket,
  AiTokenMonitorStats,
  AuthUser,
  DegreeLevel,
  FacultyBrief,
  ManagedUser,
  MeetingType,
  ThesisItem,
  UserRole,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function AdvisorPage(props: {
  searchParams: Promise<{ student?: string; tab?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  if (
    session.role !== "ADMIN" &&
    session.role !== "ADVISOR" &&
    session.role !== "CO_ADVISOR"
  ) {
    redirect("/");
  }

  const searchParams = await props.searchParams;
  const isAdmin = session.role === "ADMIN";
  const isCoAdvisor = session.role === "CO_ADVISOR";

  const [dbUser, thesesRaw, facultyRaw, usersRaw, branding, adminStatsRaw] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          studentCode: true,
          department: true,
          avatarUrl: true,
        },
      }),
      prisma.thesisProfile.findMany({
        where: isCoAdvisor
          ? {
              OR: [
                { coAdvisorId: session.id },
                { advisorId: session.id },
                { thesisAdvisors: { some: { userId: session.id } } },
              ],
            }
          : undefined,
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
        where: { role: { in: ["ADVISOR", "CO_ADVISOR"] } },
        select: { id: true, name: true, email: true, department: true, role: true },
        orderBy: { name: "asc" },
      }),
      isAdmin
        ? prisma.user.findMany({
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              degreeLevel: true,
              studentCode: true,
              department: true,
              loginCount: true,
              lastLoginAt: true,
              lastActiveAt: true,
              pdpaAcceptedAt: true,
              pdpaVersion: true,
              createdAt: true,
              thesis: {
                select: { id: true, titleTh: true },
              },
              thesisAdvisorAssignments: {
                select: { role: true },
              },
              _count: {
                select: {
                  advisedTheses: true,
                  coAdvisedTheses: true,
                  comments: true,
                },
              },
            },
            orderBy: [{ role: "asc" }, { name: "asc" }],
          })
        : Promise.resolve([]),
      getSiteSettings(),
      isAdmin
        ? (async () => {
            const startOfToday = getStartOfBangkokDay();
            const sevenDaysAgo = new Date(
              startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000
            );
            const thirtyDaysAgo = new Date(
              startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000
            );
            const [
              aiMessagesToday,
              aiMessages7Days,
              aiMessagesTotal,
              aiActiveUsersRows,
              totalLibraryItems,
              sharedLibraryItems,
              openRevisionTasks,
              usageLogs30d,
            ] = await Promise.all([
              prisma.aiChatMessage.count({
                where: { role: "USER", createdAt: { gte: startOfToday } },
              }),
              prisma.aiChatMessage.count({
                where: { role: "USER", createdAt: { gte: sevenDaysAgo } },
              }),
              prisma.aiChatMessage.count({ where: { role: "USER" } }),
              prisma.aiChatMessage.findMany({
                where: { role: "USER", createdAt: { gte: sevenDaysAgo } },
                distinct: ["userId"],
                select: { userId: true },
              }),
              prisma.researchLibraryItem.count(),
              prisma.researchLibraryItem.count({ where: { isShared: true } }),
              prisma.revisionTask.count({
                where: { status: { in: ["TODO", "STUDENT_DONE"] } },
              }),
              prisma.aiUsageLog.findMany({
                where: { createdAt: { gte: thirtyDaysAgo } },
                select: {
                  userId: true,
                  feature: true,
                  promptTokens: true,
                  outputTokens: true,
                  thoughtTokens: true,
                  totalTokens: true,
                  createdAt: true,
                  user: {
                    select: {
                      name: true,
                      role: true,
                      degreeLevel: true,
                    },
                  },
                },
              }),
            ]);

            const emptyBucket = (): AiTokenBucket => ({
              requests: 0,
              promptTokens: 0,
              outputTokens: 0,
              thoughtTokens: 0,
              totalTokens: 0,
            });
            const addToBucket = (
              bucket: AiTokenBucket,
              row: {
                promptTokens: number;
                outputTokens: number;
                thoughtTokens: number;
                totalTokens: number;
              }
            ) => {
              bucket.requests += 1;
              bucket.promptTokens += row.promptTokens;
              bucket.outputTokens += row.outputTokens;
              bucket.thoughtTokens += row.thoughtTokens;
              bucket.totalTokens += row.totalTokens;
            };

            const todayBucket = emptyBucket();
            const last7Bucket = emptyBucket();
            const last30Bucket = emptyBucket();

            const bkkKey = (d: Date) =>
              new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Bangkok",
              }).format(d);
            const bkkShortLabel = (d: Date) =>
              new Intl.DateTimeFormat("th-TH", {
                timeZone: "Asia/Bangkok",
                day: "numeric",
                month: "short",
              }).format(d);

            const dailyMap = new Map<
              string,
              { dateKey: string; label: string; requests: number; totalTokens: number }
            >();
            for (let i = 6; i >= 0; i--) {
              const dayDate = new Date(
                startOfToday.getTime() - i * 24 * 60 * 60 * 1000
              );
              const key = bkkKey(dayDate);
              dailyMap.set(key, {
                dateKey: key,
                label: bkkShortLabel(dayDate),
                requests: 0,
                totalTokens: 0,
              });
            }

            const featureMap = new Map<
              "CHAT" | "EXTRACT_TASKS" | "REPORT_SUMMARY",
              { requests: number; totalTokens: number }
            >([
              ["CHAT", { requests: 0, totalTokens: 0 }],
              ["EXTRACT_TASKS", { requests: 0, totalTokens: 0 }],
              ["REPORT_SUMMARY", { requests: 0, totalTokens: 0 }],
            ]);

            const userUsageMap = new Map<
              string,
              {
                userId: string;
                name: string;
                role: UserRole;
                degreeLevel: DegreeLevel;
                requests: number;
                totalTokens: number;
              }
            >();

            for (const row of usageLogs30d) {
              addToBucket(last30Bucket, row);
              if (row.createdAt >= sevenDaysAgo) {
                addToBucket(last7Bucket, row);
                const dEntry = dailyMap.get(bkkKey(row.createdAt));
                if (dEntry) {
                  dEntry.requests += 1;
                  dEntry.totalTokens += row.totalTokens;
                }
                const fKey =
                  row.feature === "EXTRACT_TASKS" ||
                  row.feature === "REPORT_SUMMARY"
                    ? row.feature
                    : "CHAT";
                const fEntry = featureMap.get(fKey)!;
                fEntry.requests += 1;
                fEntry.totalTokens += row.totalTokens;

                const uEntry = userUsageMap.get(row.userId) || {
                  userId: row.userId,
                  name: row.user.name,
                  role: row.user.role as UserRole,
                  degreeLevel: (row.user.degreeLevel === "DOCTORAL"
                    ? "DOCTORAL"
                    : "MASTER") as DegreeLevel,
                  requests: 0,
                  totalTokens: 0,
                };
                uEntry.requests += 1;
                uEntry.totalTokens += row.totalTokens;
                userUsageMap.set(row.userId, uEntry);
              }
              if (row.createdAt >= startOfToday) {
                addToBucket(todayBucket, row);
              }
            }

            const tokenMonitor: AiTokenMonitorStats = {
              today: todayBucket,
              last7Days: last7Bucket,
              last30Days: last30Bucket,
              dailySeries7d: Array.from(dailyMap.values()),
              byFeature7d: (
                ["CHAT", "EXTRACT_TASKS", "REPORT_SUMMARY"] as const
              ).map((feature) => ({
                feature,
                ...(featureMap.get(feature) || { requests: 0, totalTokens: 0 }),
              })),
              topUsers7d: Array.from(userUsageMap.values())
                .sort((a, b) => b.totalTokens - a.totalTokens)
                .slice(0, 5),
            };

            return {
              aiMessagesToday,
              aiMessages7Days,
              aiMessagesTotal,
              aiActiveUsers7Days: aiActiveUsersRows.length,
              totalLibraryItems,
              sharedLibraryItems,
              openRevisionTasks,
              tokenMonitor,
            };
          })()
        : Promise.resolve(null),
    ]);

  if (!dbUser) redirect("/login");

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as AuthUser["role"],
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
  };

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
        user,
        branding.allowPeerLinkSharing
      ),
      nextMeetingAt: t.nextMeetingAt ? t.nextMeetingAt.toISOString() : null,
      nextMeetingType: (t.nextMeetingType as MeetingType | null) ?? null,
      averageProgress: calculateAverageProgress(t),
      lastAdvisorUpdate: t.lastAdvisorUpdate.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      meetingNotes: t.meetingNotes.map((mn) => ({
        ...mn,
        meetingType: (mn.meetingType === "ONLINE"
          ? "ONLINE"
          : "IN_CLASS") as MeetingType,
        meetingDate: mn.meetingDate.toISOString(),
        createdAt: mn.createdAt.toISOString(),
      })),
    };
  });

  const allFaculty: FacultyBrief[] = facultyRaw.map((f) => ({
    ...f,
    role: f.role as AuthUser["role"],
  }));
  const advisors: FacultyBrief[] = [
    ...allFaculty.filter((f) => f.role === "ADVISOR"),
    ...allFaculty.filter((f) => f.role !== "ADVISOR"),
  ];
  const coAdvisors: FacultyBrief[] = [
    ...allFaculty.filter((f) => f.role === "CO_ADVISOR"),
    ...allFaculty.filter((f) => f.role !== "CO_ADVISOR"),
  ];

  const users: ManagedUser[] = usersRaw.map((u) => {
    const { thesisAdvisorAssignments, ...rest } = u;
    const mainCount = thesisAdvisorAssignments.filter((a) => a.role === "MAIN").length;
    const coCount = thesisAdvisorAssignments.filter((a) => a.role === "CO").length;
    return {
      ...rest,
      role: u.role as ManagedUser["role"],
      degreeLevel: (u.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
      loginCount: u.loginCount,
      pdpaAcceptedAt: u.pdpaAcceptedAt ? u.pdpaAcceptedAt.toISOString() : null,
      pdpaVersion: u.pdpaVersion ?? null,
      createdAt: u.createdAt.toISOString(),
      _count: {
        ...u._count,
        advisedTheses: Math.max(mainCount, u._count.advisedTheses),
        coAdvisedTheses: Math.max(coCount, u._count.coAdvisedTheses),
      },
    };
  });

  const adminInsights: AdminInsights | null =
    isAdmin && adminStatsRaw
      ? {
          totalUsers: users.length,
          pdpaAcceptedCount: users.filter((u) => Boolean(u.pdpaAcceptedAt))
            .length,
          pdpaCurrentVersionCount: users.filter(
            (u) => u.pdpaVersion === PDPA_POLICY_VERSION
          ).length,
          pdpaPolicyVersion: PDPA_POLICY_VERSION,
          ...adminStatsRaw,
        }
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <AdvisorPanelClient
          currentUser={user}
          initialBranding={branding}
          initialTheses={theses}
          initialUsers={users}
          initialAdvisors={advisors}
          initialCoAdvisors={coAdvisors}
          initialSelectedThesisId={searchParams.student}
          initialTab={searchParams.tab}
          adminInsights={adminInsights}
        />
      </main>
    </div>
  );
}
