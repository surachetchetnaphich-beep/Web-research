import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import { calculateAverageProgress } from "@/lib/thesis-utils";
import Navbar from "@/components/Navbar";
import MentorHubClient from "@/components/MentorHubClient";
import type {
  AuthUser,
  DegreeLevel,
  MentorQuestionItem,
} from "@/types/thesis";

export const dynamic = "force-dynamic";

export default async function MentorPage(props: {
  searchParams: Promise<{ ask?: string }>;
}) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");

  const searchParams = await props.searchParams;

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
        thesis: {
          select: {
            id: true,
            degreeLevel: true,
            chapter1: true,
            chapter2: true,
            chapter3: true,
            chapter4: true,
            chapter5: true,
          },
        },
      },
    }),
    getSiteSettings(),
  ]);

  if (!dbUser) redirect("/login");

  const isStudent = dbUser.role === "STUDENT";
  const myDegree: DegreeLevel =
    dbUser.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
  const threshold = branding.mentorThresholdPercent;
  const myAvg = dbUser.thesis ? calculateAverageProgress(dbUser.thesis) : 0;

  const [directory, rawQuestions] = await Promise.all([
    getMentorDirectory(threshold, isStudent ? myDegree : undefined),
    prisma.mentorQuestion.findMany({
      where: isStudent ? { degreeLevel: myDegree } : undefined,
      include: {
        asker: {
          select: {
            id: true,
            name: true,
            studentCode: true,
            degreeLevel: true,
            thesis: {
              select: {
                id: true,
                chapter1: true,
                chapter2: true,
                chapter3: true,
                chapter4: true,
                chapter5: true,
              },
            },
          },
        },
        targetMentor: {
          select: {
            id: true,
            name: true,
            studentCode: true,
          },
        },
        answers: {
          include: {
            mentor: {
              select: {
                id: true,
                name: true,
                studentCode: true,
                degreeLevel: true,
                thesis: {
                  select: {
                    id: true,
                    chapter1: true,
                    chapter2: true,
                    chapter3: true,
                    chapter4: true,
                    chapter5: true,
                  },
                },
              },
            },
          },
          orderBy: [{ isBest: "desc" }, { createdAt: "asc" }],
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    }),
  ]);

  const user: AuthUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role as AuthUser["role"],
    degreeLevel: myDegree,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
    avatarUrl: dbUser.avatarUrl ?? null,
    thesisId: dbUser.thesis?.id ?? null,
  };

  const questions: MentorQuestionItem[] = rawQuestions.map((q) => ({
    id: q.id,
    askerId: q.askerId,
    targetMentorId: q.targetMentorId,
    degreeLevel: (q.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    chapter: q.chapter,
    title: q.title,
    content: q.content,
    status: q.status === "RESOLVED" ? "RESOLVED" : "OPEN",
    bestAnswerId: q.bestAnswerId,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
    asker: {
      id: q.asker.id,
      name: q.asker.name,
      studentCode: q.asker.studentCode,
      degreeLevel: (q.asker.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      thesisId: q.asker.thesis?.id ?? null,
      averageProgress: q.asker.thesis
        ? calculateAverageProgress(q.asker.thesis)
        : 0,
    },
    targetMentor: q.targetMentor,
    answers: q.answers.map((a) => {
      const mInfo = directory.byStudentId.get(a.mentorId);
      const mAvg = a.mentor.thesis ? calculateAverageProgress(a.mentor.thesis) : 0;
      return {
        id: a.id,
        questionId: a.questionId,
        mentorId: a.mentorId,
        content: a.content,
        isBest: a.isBest,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        mentor: {
          id: a.mentor.id,
          name: a.mentor.name,
          studentCode: a.mentor.studentCode,
          degreeLevel: (a.mentor.degreeLevel === "DOCTORAL"
            ? "DOCTORAL"
            : "MASTER") as DegreeLevel,
          thesisId: a.mentor.thesis?.id ?? null,
          averageProgress: mAvg,
          isMentor: mInfo?.isMentor ?? mAvg >= threshold,
          isBestMentor: mInfo?.isBestMentor ?? false,
          bestAnswerCount: mInfo?.bestAnswerCount ?? 0,
        },
      };
    }),
  }));

  const myMentorInfo = directory.byStudentId.get(dbUser.id) || {
    isMentor: isStudent && myAvg >= threshold,
    isBestMentor: false,
    bestAnswerCount: 0,
    answerCount: 0,
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} branding={branding} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <MentorHubClient
          user={user}
          thresholdPercent={threshold}
          myProgress={myAvg}
          myMentorInfo={myMentorInfo}
          initialMentors={directory.mentors}
          initialQuestions={questions}
          initialAskMentorId={searchParams.ask || null}
        />
      </main>
    </div>
  );
}
