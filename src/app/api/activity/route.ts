import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { calculateAverageProgress, formatThaiDateTime } from "@/lib/thesis-utils";

export interface ActivityNotification {
  id: string;
  type:
    | "ANNOUNCEMENT"
    | "COMMENT"
    | "REPLY"
    | "MEETING_NOTE"
    | "UPCOMING_MEETING"
    | "CHAT"
    | "FEEDBACK"
    | "MENTOR"
    | "REVISION_TASK"
    | "LIBRARY";
  title: string;
  subtitle: string;
  href: string;
  timestamp: string;
  actorName?: string;
}

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const isStudent = session.role === "STUDENT";
  const isAdmin = session.role === "ADMIN";
  let studentDegree = "MASTER";
  let isStudentMentor = false;
  if (isStudent) {
    const [dbMe, settings] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          degreeLevel: true,
          thesis: {
            select: {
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
    studentDegree = dbMe?.degreeLevel || "MASTER";
    if (dbMe?.thesis) {
      isStudentMentor =
        calculateAverageProgress(dbMe.thesis) >= settings.mentorThresholdPercent;
    }
  }

  const [
    announcements,
    comments,
    meetingNotes,
    upcomingMeetings,
    incomingChats,
    recentFeedback,
    mentorQuestions,
    mentorReplies,
    myBestAnswers,
    revisionTasks,
    sharedLibraryItems,
  ] = await Promise.all([
      prisma.announcement.findMany({
        where: isStudent
          ? { targetDegree: { in: ["ALL", studentDegree] } }
          : undefined,
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.comment.findMany({
        where: isStudent ? { thesis: { studentId: session.id } } : undefined,
        include: {
          author: { select: { id: true, name: true, role: true } },
          thesis: {
            select: {
              id: true,
              student: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.meetingNote.findMany({
        where: isStudent ? { thesis: { studentId: session.id } } : undefined,
        include: {
          author: { select: { id: true, name: true } },
          thesis: {
            select: {
              id: true,
              student: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.thesisProfile.findMany({
        where: {
          nextMeetingAt: {
            gte: now,
            lte: next7Days,
          },
          ...(isStudent ? { studentId: session.id } : {}),
        },
        include: {
          student: { select: { name: true } },
        },
        orderBy: { nextMeetingAt: "asc" },
        take: 6,
      }),
      prisma.chatMessage.findMany({
        where: {
          receiverId: session.id,
        },
        include: {
          sender: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      isAdmin
        ? prisma.feedbackEntry.findMany({
            include: {
              author: { select: { name: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 6,
          })
        : Promise.resolve([]),
      isStudent && isStudentMentor
        ? prisma.mentorQuestion.findMany({
            where: {
              degreeLevel: studentDegree,
              status: "OPEN",
              askerId: { not: session.id },
            },
            include: {
              asker: { select: { name: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 5,
          })
        : Promise.resolve([]),
      isStudent
        ? prisma.mentorAnswer.findMany({
            where: {
              question: { askerId: session.id },
            },
            include: {
              mentor: { select: { name: true } },
              question: { select: { id: true, title: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 5,
          })
        : Promise.resolve([]),
      isStudent && isStudentMentor
        ? prisma.mentorAnswer.findMany({
            where: {
              mentorId: session.id,
              isBest: true,
            },
            include: {
              question: { select: { id: true, title: true, updatedAt: true } },
            },
            orderBy: { updatedAt: "desc" },
            take: 4,
          })
        : Promise.resolve([]),
      // Revision Checklist events:
      // - STUDENT: newly assigned by advisor or verified by advisor
      // - FACULTY/ADMIN: submitted by student as STUDENT_DONE (awaiting verification)
      isStudent
        ? prisma.revisionTask.findMany({
            where: {
              thesis: { studentId: session.id },
              OR: [
                { createdById: { not: session.id } },
                { status: "VERIFIED" },
              ],
            },
            include: {
              createdBy: { select: { name: true } },
              verifiedBy: { select: { name: true } },
              thesis: {
                select: { id: true, student: { select: { name: true } } },
              },
            },
            orderBy: { updatedAt: "desc" },
            take: 6,
          })
        : prisma.revisionTask.findMany({
            where: {
              status: "STUDENT_DONE",
              ...(session.role === "CO_ADVISOR"
                ? {
                    thesis: {
                      OR: [
                        { coAdvisorId: session.id },
                        { advisorId: session.id },
                        { thesisAdvisors: { some: { userId: session.id } } },
                      ],
                    },
                  }
                : {}),
            },
            include: {
              createdBy: { select: { name: true } },
              verifiedBy: { select: { name: true } },
              thesis: {
                select: { id: true, student: { select: { name: true } } },
              },
            },
            orderBy: { updatedAt: "desc" },
            take: 6,
          }),
      // Shared Research Library events (exclude own shares)
      prisma.researchLibraryItem.findMany({
        where: {
          ownerId: { not: session.id },
          isShared: true,
          ...(isStudent
            ? studentDegree === "DOCTORAL"
              ? { shareToDoctoral: true }
              : { shareToMaster: true }
            : { OR: [{ shareToMaster: true }, { shareToDoctoral: true }] }),
        },
        include: {
          owner: { select: { name: true } },
        },
        orderBy: [{ sharedAt: "desc" }, { updatedAt: "desc" }],
        take: 5,
      }),
    ]);

  const items: ActivityNotification[] = [];

  for (const m of upcomingMeetings) {
    if (!m.nextMeetingAt) continue;
    const mode = m.nextMeetingType === "ONLINE" ? "Online" : "In-Class";
    items.push({
      id: `meeting-${m.id}-${m.nextMeetingAt.getTime()}`,
      type: "UPCOMING_MEETING",
      title: `นัดหมาย (${mode}): ${m.student.name}`,
      subtitle: `${formatThaiDateTime(m.nextMeetingAt)}${
        m.nextMeetingLocation ? ` · ${m.nextMeetingLocation}` : ""
      }`,
      href: `/students/${m.id}`,
      timestamp: m.updatedAt.toISOString(),
    });
  }

  for (const a of announcements) {
    items.push({
      id: `ann-${a.id}`,
      type: "ANNOUNCEMENT",
      title: `ข่าวสาร: ${a.title}`,
      subtitle: a.description || (a.url ? `แนบลิงก์: ${a.urlLabel || a.url}` : "ประกาศใหม่"),
      href: "/announcements",
      timestamp: a.createdAt.toISOString(),
      actorName: a.author.name,
    });
  }

  for (const c of comments) {
    const isReply = Boolean(c.parentId);
    items.push({
      id: `comment-${c.id}`,
      type: isReply ? "REPLY" : "COMMENT",
      title: isReply
        ? `${c.author.name} ตอบกลับข้อเสนอแนะ (${c.thesis.student.name})`
        : `${c.author.name} เพิ่มข้อเสนอแนะให้ ${c.thesis.student.name}`,
      subtitle: c.content,
      href: `/students/${c.thesis.id}`,
      timestamp: c.createdAt.toISOString(),
      actorName: c.author.name,
    });
  }

  for (const mn of meetingNotes) {
    items.push({
      id: `note-${mn.id}`,
      type: "MEETING_NOTE",
      title: `บันทึกการให้คำปรึกษา: ${mn.thesis.student.name} (${mn.snapshotAvg}%)`,
      subtitle: mn.summary,
      href: `/students/${mn.thesis.id}`,
      timestamp: mn.createdAt.toISOString(),
      actorName: mn.author.name,
    });
  }

  for (const chat of incomingChats) {
    items.push({
      id: `chat-${chat.id}`,
      type: "CHAT",
      title: `ข้อความแชตจาก ${chat.sender.name}${!chat.readAt ? " (ใหม่)" : ""}`,
      subtitle:
        chat.content ||
        (chat.attachmentUrl
          ? `แนบลิงก์เอกสาร: ${chat.attachmentLabel || chat.attachmentUrl}`
          : "ข้อความใหม่"),
      href: `/chat?peer=${chat.senderId}`,
      timestamp: chat.createdAt.toISOString(),
      actorName: chat.sender.name,
    });
  }

  for (const fb of recentFeedback) {
    const senderLabel = fb.isAnonymous
      ? "ผู้ส่งไม่ระบุตัวตน"
      : fb.author?.name || "ผู้ใช้งาน";
    items.push({
      id: `fb-${fb.id}`,
      type: "FEEDBACK",
      title:
        fb.type === "EVALUATION"
          ? `แบบประเมินระบบใหม่ (${fb.ratingOverall ?? "-"}/5 ★) — ${senderLabel}`
          : `แจ้งปัญหาวิจัย: ${fb.title}`,
      subtitle:
        fb.message ||
        (fb.type === "EVALUATION"
          ? `ความสะดวก ${fb.ratingUsability}/5 · ติดตามงาน ${fb.ratingTracking}/5`
          : `โดย ${senderLabel}`),
      href: "/feedback",
      timestamp: fb.createdAt.toISOString(),
      actorName: senderLabel,
    });
  }

  for (const mq of mentorQuestions) {
    const directed = mq.targetMentorId === session.id;
    items.push({
      id: `mentor-q-${mq.id}`,
      type: "MENTOR",
      title: directed
        ? `คำขอคำแนะนำถึงคุณโดยตรงจาก ${mq.asker.name}`
        : `คำขอคำแนะนำจาก ${mq.asker.name}`,
      subtitle: mq.title,
      href: "/mentor",
      timestamp: mq.createdAt.toISOString(),
      actorName: mq.asker.name,
    });
  }

  for (const ma of mentorReplies) {
    items.push({
      id: `mentor-a-${ma.id}`,
      type: "MENTOR",
      title: `Mentor ${ma.mentor.name} ตอบคำถามวิจัยของคุณ`,
      subtitle: `${ma.question.title}: ${ma.content}`,
      href: "/mentor",
      timestamp: ma.createdAt.toISOString(),
      actorName: ma.mentor.name,
    });
  }

  for (const best of myBestAnswers) {
    items.push({
      id: `mentor-best-${best.id}`,
      type: "MENTOR",
      title: "คำแนะนำของคุณได้รับเลือกเป็นประโยชน์สูงสุด! 🏆",
      subtitle: best.question.title,
      href: "/mentor",
      timestamp: best.question.updatedAt.toISOString(),
    });
  }

  for (const rt of revisionTasks) {
    if (isStudent) {
      const isVerified = rt.status === "VERIFIED";
      items.push({
        id: `revtask-${rt.id}-${rt.status}`,
        type: "REVISION_TASK",
        title: isVerified
          ? `ตรวจรับรองแล้ว ✓ (${rt.verifiedBy?.name || "อาจารย์"})`
          : `รายการแก้ไขใหม่จาก ${rt.createdBy.name}`,
        subtitle: rt.title,
        href: `/students/${rt.thesis.id}`,
        timestamp: (
          (isVerified ? rt.verifiedAt : null) ||
          rt.updatedAt ||
          rt.createdAt
        ).toISOString(),
        actorName: isVerified
          ? rt.verifiedBy?.name || "อาจารย์"
          : rt.createdBy.name,
      });
    } else {
      items.push({
        id: `revtask-done-${rt.id}-${rt.updatedAt.getTime()}`,
        type: "REVISION_TASK",
        title: `${rt.thesis.student.name} แก้ไขงานเสร็จแล้ว (รอตรวจ)`,
        subtitle: rt.title,
        href: `/students/${rt.thesis.id}`,
        timestamp: (rt.completedAt || rt.updatedAt).toISOString(),
        actorName: rt.thesis.student.name,
      });
    }
  }

  for (const lib of sharedLibraryItems) {
    items.push({
      id: `lib-${lib.id}`,
      type: "LIBRARY",
      title: `ห้องสมุดวิจัยส่วนกลาง: ${lib.title}`,
      subtitle: `แชร์โดย ${lib.owner.name}${
        lib.authorsYear ? ` · ${lib.authorsYear}` : ""
      }`,
      href: "/library?tab=shared",
      timestamp: (lib.sharedAt || lib.updatedAt).toISOString(),
      actorName: lib.owner.name,
    });
  }

  // Sort newest first (keep upcoming meetings near the top by sorting all by timestamp desc)
  items.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return NextResponse.json({
    activities: items.slice(0, 24),
  });
}
