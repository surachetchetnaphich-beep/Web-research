import { prisma } from "@/lib/prisma";
import { calculateAverageProgress } from "@/lib/thesis-utils";
import type {
  DegreeLevel,
  MentorProfileItem,
  ThesisMentorInfo,
} from "@/types/thesis";

export interface MentorDirectoryResult {
  thresholdPercent: number;
  byStudentId: Map<string, ThesisMentorInfo>;
  mentors: MentorProfileItem[];
}

/**
 * Computes Mentor status (>= thresholdPercent) and "The Best Mentor" status
 * (highest count of best-marked answers >= 1 within each degree cohort) for all students.
 */
export async function getMentorDirectory(
  thresholdPercent: number,
  degreeFilter?: DegreeLevel
): Promise<MentorDirectoryResult> {
  const [theses, allAnswers] = await Promise.all([
    prisma.thesisProfile.findMany({
      where: degreeFilter ? { degreeLevel: degreeFilter } : undefined,
      select: {
        id: true,
        studentId: true,
        degreeLevel: true,
        researchArea: true,
        titleTh: true,
        chapter1: true,
        chapter2: true,
        chapter3: true,
        chapter4: true,
        chapter5: true,
        student: {
          select: {
            id: true,
            name: true,
            studentCode: true,
            avatarUrl: true,
          },
        },
      },
    }),
    prisma.mentorAnswer.findMany({
      select: {
        mentorId: true,
        isBest: true,
      },
    }),
  ]);

  const answerCountByUser = new Map<string, number>();
  const bestCountByUser = new Map<string, number>();
  for (const ans of allAnswers) {
    answerCountByUser.set(
      ans.mentorId,
      (answerCountByUser.get(ans.mentorId) || 0) + 1
    );
    if (ans.isBest) {
      bestCountByUser.set(
        ans.mentorId,
        (bestCountByUser.get(ans.mentorId) || 0) + 1
      );
    }
  }

  // First pass: find highest bestAnswerCount per degree cohort among eligible Mentors
  let maxBestMaster = 0;
  let maxBestDoctoral = 0;

  const computed = theses.map((t) => {
    const avg = calculateAverageProgress(t);
    const deg: DegreeLevel =
      t.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
    const isMentor = avg >= thresholdPercent;
    const answerCount = answerCountByUser.get(t.studentId) || 0;
    const bestAnswerCount = bestCountByUser.get(t.studentId) || 0;

    if (isMentor && bestAnswerCount > 0) {
      if (deg === "DOCTORAL") {
        if (bestAnswerCount > maxBestDoctoral) maxBestDoctoral = bestAnswerCount;
      } else {
        if (bestAnswerCount > maxBestMaster) maxBestMaster = bestAnswerCount;
      }
    }

    return {
      thesis: t,
      avg,
      deg,
      isMentor,
      answerCount,
      bestAnswerCount,
    };
  });

  const byStudentId = new Map<string, ThesisMentorInfo>();
  const mentors: MentorProfileItem[] = [];

  for (const item of computed) {
    const cohortMax =
      item.deg === "DOCTORAL" ? maxBestDoctoral : maxBestMaster;
    const isBestMentor =
      item.isMentor &&
      cohortMax > 0 &&
      item.bestAnswerCount === cohortMax;

    const info: ThesisMentorInfo = {
      isMentor: item.isMentor,
      isBestMentor,
      bestAnswerCount: item.bestAnswerCount,
      answerCount: item.answerCount,
    };
    byStudentId.set(item.thesis.studentId, info);

    if (item.isMentor) {
      mentors.push({
        userId: item.thesis.studentId,
        thesisId: item.thesis.id,
        name: item.thesis.student.name,
        studentCode: item.thesis.student.studentCode,
        avatarUrl: item.thesis.student.avatarUrl ?? null,
        degreeLevel: item.deg,
        researchArea: item.thesis.researchArea,
        titleTh: item.thesis.titleTh,
        averageProgress: item.avg,
        isMentor: true,
        isBestMentor,
        bestAnswerCount: item.bestAnswerCount,
        answerCount: item.answerCount,
      });
    }
  }

  // Sort Mentors: The Best Mentor first -> highest bestAnswerCount -> highest answerCount -> highest progress -> name
  mentors.sort((a, b) => {
    if (a.isBestMentor !== b.isBestMentor) return a.isBestMentor ? -1 : 1;
    if (a.bestAnswerCount !== b.bestAnswerCount)
      return b.bestAnswerCount - a.bestAnswerCount;
    if (a.answerCount !== b.answerCount) return b.answerCount - a.answerCount;
    if (a.averageProgress !== b.averageProgress)
      return b.averageProgress - a.averageProgress;
    return a.name.localeCompare(b.name, "th");
  });

  return {
    thresholdPercent,
    byStudentId,
    mentors,
  };
}
