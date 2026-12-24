import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  CHAPTER_LABELS,
  applyChapterLinksPrivacy,
  calculateAverageProgress,
  countCompletedMilestones,
  extractMilestoneState,
  extractThesisAdvisors,
  formatThaiDate,
  formatThaiDateTime,
  getDaysSince,
  getDegreeMeta,
  getMeetingTypeMeta,
  getMilestonesForDegree,
  getStatusMeta,
  parseChapterLinks,
  parseChapterNotes,
} from "@/lib/thesis-utils";
import type { DegreeLevel, UserRole } from "@/types/thesis";

export interface AgentActor {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  degreeLevel: DegreeLevel;
  studentCode: string | null;
  department: string | null;
}

export interface AgentToolSchema {
  name: string;
  description: string;
  statusLabel: string;
  parameters: {
    type: "OBJECT";
    properties: Record<
      string,
      {
        type: "STRING";
        description: string;
        enum?: string[];
      }
    >;
    required?: string[];
  };
}

let cachedGuideText: string | null = null;

async function readStudentGuideText(): Promise<string> {
  if (cachedGuideText !== null) return cachedGuideText;
  try {
    const filePath = path.join(process.cwd(), "docs", "STUDENT_GUIDE.md");
    const raw = await readFile(filePath, "utf8");
    cachedGuideText = raw.slice(0, 6000);
    return cachedGuideText;
  } catch {
    cachedGuideText =
      "คู่มือการใช้งานระบบ ThesisTrack: หน้าหลักแสดงความคืบหน้าบทที่ 1-5, เกณฑ์จบ, นัดหมายครั้งถัดไป และ Next Action; หน้าโปรไฟล์ (/my-thesis) แก้ไขหัวข้อ ไอเดีย ระเบียบวิธีวิจัย บันทึกรายบท และลิงก์เอกสารแบบกำหนดความเป็นส่วนตัวได้; หน้า /mentor สำหรับขอคำแนะนำจากพี่เลี้ยงวิจัย; หน้า /announcements สำหรับประกาศและแบบฟอร์ม; หน้า /chat สำหรับสนทนากับอาจารย์";
    return cachedGuideText;
  }
}

export function getToolDeclarationsForRole(role: UserRole): AgentToolSchema[] {
  const commonTools: AgentToolSchema[] = [
    {
      name: "search_announcements",
      description:
        "ค้นหาประกาศ ข่าวสาร แบบฟอร์ม Template หรือกำหนดการของหลักสูตรในระบบ ThesisTrack",
      statusLabel: "กำลังตรวจสอบประกาศและลิงก์สำคัญของหลักสูตร...",
      parameters: {
        type: "OBJECT",
        properties: {
          query: {
            type: "STRING",
            description: "คำค้นหา (เว้นว่างเพื่อดึงประกาศล่าสุด)",
          },
          category: {
            type: "STRING",
            description: "หมวดหมู่ประกาศ",
            enum: ["ALL", "ANNOUNCEMENT", "FORM", "RESOURCE", "SCHEDULE"],
          },
        },
      },
    },
    {
      name: "search_mentor_qa",
      description:
        "ค้นหากระทู้ถาม-ตอบใน Peer Mentor Hub (เฉพาะหลักสูตรเดียวกันสำหรับนักศึกษา)",
      statusLabel: "กำลังค้นหากระทู้ถาม-ตอบจาก Mentor Hub...",
      parameters: {
        type: "OBJECT",
        properties: {
          query: {
            type: "STRING",
            description: "คำค้นหาในหัวข้อหรือเนื้อหากระทู้",
          },
          chapter: {
            type: "STRING",
            description: "กรองตามบท",
            enum: [
              "ALL",
              "GENERAL",
              "chapter1",
              "chapter2",
              "chapter3",
              "chapter4",
              "chapter5",
            ],
          },
        },
      },
    },
    {
      name: "search_research_library",
      description:
        "ค้นหาเอกสารและบทความวิจัยในห้องสมุดส่วนตัวของผู้ใช้ และห้องสมุดวิจัยส่วนกลางที่แชร์ให้หลักสูตรนี้ (ช่วยแนะนำ Paper อ้างอิงหรือทบทวนวรรณกรรม)",
      statusLabel: "กำลังค้นหาเอกสารในห้องสมุดวิจัย...",
      parameters: {
        type: "OBJECT",
        properties: {
          query: {
            type: "STRING",
            description: "คำค้นหา (ชื่อบทความ ผู้แต่ง แท็ก หรือคำสำคัญ เว้นว่างเพื่อดึงรายการล่าสุด)",
          },
          scope: {
            type: "STRING",
            description: "ALL = ทั้งห้องสมุดส่วนตัวและส่วนกลาง, MY = เฉพาะส่วนตัว, SHARED = เฉพาะส่วนกลาง",
            enum: ["ALL", "MY", "SHARED"],
          },
        },
      },
    },
    {
      name: "get_system_guide",
      description:
        "อ่านคู่มือการใช้งานระบบ ThesisTrack เพื่อตอบคำถามเรื่องวิธีใช้งานฟีเจอร์ต่างๆ",
      statusLabel: "กำลังเปิดคู่มือการใช้งานระบบ...",
      parameters: {
        type: "OBJECT",
        properties: {},
      },
    },
  ];

  if (role === "STUDENT") {
    return [
      {
        name: "get_my_thesis_profile",
        description:
          "ดึงข้อมูลวิทยานิพนธ์ของนักศึกษาเจ้าของบัญชีนี้ (หัวข้อ, ไอเดีย, ระเบียบวิธีวิจัย, ความคืบหน้าบทที่ 1-5, บันทึกรายบท, เกณฑ์จบ Milestones, Next Action, นัดหมายครั้งถัดไป และอาจารย์ที่ปรึกษา)",
        statusLabel: "กำลังอ่านข้อมูลวิทยานิพนธ์ของคุณ...",
        parameters: {
          type: "OBJECT",
          properties: {},
        },
      },
      {
        name: "get_my_meetings_and_comments",
        description:
          "ดึงประวัติบันทึกการให้คำปรึกษา (Meeting Notes) และข้อเสนอแนะจากอาจารย์ (Comments) ล่าสุดของนักศึกษาเจ้าของบัญชีนี้",
        statusLabel: "กำลังอ่านบันทึกการพบอาจารย์และข้อเสนอแนะล่าสุด...",
        parameters: {
          type: "OBJECT",
          properties: {},
        },
      },
      ...commonTools,
    ];
  }

  // ADVISOR, CO_ADVISOR, ADMIN
  return [
    {
      name: "get_cohort_overview",
      description:
        "สรุปภาพรวมความคืบหน้านักศึกษา สถานะ (ON_TRACK/NEEDS_ATTENTION/AT_RISK/COMPLETED) นักศึกษาที่ไม่เคลื่อนไหวนานเกิน 14 วัน และความคืบหน้าเฉลี่ย",
      statusLabel: "กำลังวิเคราะห์ภาพรวมความคืบหน้านักศึกษา...",
      parameters: {
        type: "OBJECT",
        properties: {
          scope: {
            type: "STRING",
            description:
              "ADVISED = เฉพาะนักศึกษาในความดูแลของอาจารย์ท่านนี้, ALL = นักศึกษาทั้งหมดในระบบ",
            enum: ["ADVISED", "ALL"],
          },
          degreeLevel: {
            type: "STRING",
            description: "กรองระดับการศึกษา",
            enum: ["ALL", "MASTER", "DOCTORAL"],
          },
          status: {
            type: "STRING",
            description: "กรองตามสถานะความคืบหน้า",
            enum: ["ALL", "ON_TRACK", "NEEDS_ATTENTION", "AT_RISK", "COMPLETED"],
          },
        },
      },
    },
    {
      name: "get_student_thesis_detail",
      description:
        "ค้นหาและดึงข้อมูลวิทยานิพนธ์เชิงลึกของนักศึกษารายบุคคล (ความคืบหน้าบท 1-5, บันทึกรายบท, เกณฑ์จบ, Meeting Notes และ Comments ล่าสุด) เพื่อเตรียม Brief ก่อนพบนักศึกษา",
      statusLabel: "กำลังค้นหาข้อมูลวิทยานิพนธ์ของนักศึกษา...",
      parameters: {
        type: "OBJECT",
        properties: {
          query: {
            type: "STRING",
            description: "ชื่อนักศึกษา รหัสนักศึกษา หรือคำบางส่วนของชื่อหัวข้อวิทยานิพนธ์",
          },
        },
        required: ["query"],
      },
    },
    {
      name: "get_upcoming_meetings",
      description:
        "ดึงรายการนัดพบนักศึกษาที่กำลังจะมาถึง พร้อมรูปแบบ (In-Class/Online), สถานที่ และ Next Action",
      statusLabel: "กำลังตรวจสอบตารางนัดหมายที่กำลังจะมาถึง...",
      parameters: {
        type: "OBJECT",
        properties: {
          scope: {
            type: "STRING",
            description: "ADVISED = เฉพาะนักศึกษาในความดูแล, ALL = ทั้งหมด",
            enum: ["ADVISED", "ALL"],
          },
        },
      },
    },
    ...commonTools,
  ];
}

export function getToolStatusLabel(role: UserRole, toolName: string): string {
  const decl = getToolDeclarationsForRole(role).find(
    (t) => t.name === toolName
  );
  return decl?.statusLabel || "กำลังตรวจสอบข้อมูลในระบบ...";
}

export async function executeAgentTool(
  actor: AgentActor,
  toolName: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const allowedTools = new Set(
    getToolDeclarationsForRole(actor.role).map((t) => t.name)
  );
  if (!allowedTools.has(toolName)) {
    return { error: "ไม่อนุญาตให้เรียกใช้เครื่องมือนี้ตามสิทธิ์บทบาทของคุณ" };
  }

  switch (toolName) {
    case "get_my_thesis_profile":
      return runGetMyThesisProfile(actor);
    case "get_my_meetings_and_comments":
      return runGetMyMeetingsAndComments(actor);
    case "get_cohort_overview":
      return runGetCohortOverview(actor, args);
    case "get_student_thesis_detail":
      return runGetStudentThesisDetail(actor, args);
    case "get_upcoming_meetings":
      return runGetUpcomingMeetings(actor, args);
    case "search_announcements":
      return runSearchAnnouncements(actor, args);
    case "search_mentor_qa":
      return runSearchMentorQA(actor, args);
    case "search_research_library":
      return runSearchResearchLibrary(actor, args);
    case "get_system_guide":
      return { guideMarkdown: await readStudentGuideText() };
    default:
      return { error: `ไม่พบเครื่องมือ ${toolName}` };
  }
}

async function runGetMyThesisProfile(actor: AgentActor) {
  const [thesis, settings] = await Promise.all([
    prisma.thesisProfile.findUnique({
      where: { studentId: actor.id },
      include: {
        advisor: { select: { id: true, name: true, email: true, department: true } },
        coAdvisor: { select: { id: true, name: true, email: true, department: true } },
        thesisAdvisors: {
          include: {
            user: { select: { id: true, name: true, email: true, department: true } },
          },
        },
        revisionTasks: {
          orderBy: [{ status: "asc" }, { createdAt: "desc" }],
          take: 25,
          select: {
            title: true,
            chapter: true,
            status: true,
            dueDate: true,
            note: true,
          },
        },
      },
    }),
    getSiteSettings(),
  ]);

  if (!thesis) {
    return {
      hasThesis: false,
      message: "ยังไม่มีข้อมูลโปรไฟล์วิทยานิพนธ์ของนักศึกษาในระบบ",
    };
  }

  const avg = calculateAverageProgress(thesis);
  const milestoneDefs = getMilestonesForDegree(
    thesis.degreeLevel,
    settings.milestoneDefinitions,
    settings.doctoralMilestoneDefinitions
  );
  const mState = extractMilestoneState(thesis);
  const milestones = milestoneDefs.map((m) => ({
    key: m.key,
    label: m.full,
    completed: Boolean(mState[m.key]),
  }));
  const chapterNotes = parseChapterNotes(thesis.chapterNotes);
  const chapterLinks = parseChapterLinks(thesis.chapterLinks);
  const { advisors, coAdvisors } = extractThesisAdvisors(thesis);

  return {
    hasThesis: true,
    degreeLevel: getDegreeMeta(thesis.degreeLevel).full,
    titleTh: thesis.titleTh,
    titleEn: thesis.titleEn || null,
    researchArea: thesis.researchArea,
    status: thesis.status,
    statusLabel: getStatusMeta(thesis.status).label,
    averageProgress: avg,
    chapters: CHAPTER_LABELS.map((c) => {
      const revLinks = chapterLinks[c.key]?.items || [];
      return {
        chapter: c.full,
        percent: thesis[c.key],
        note: chapterNotes[c.key] || "",
        revisionLinksCount: revLinks.length,
        revisionHistory: revLinks.map((l, idx) => ({
          round: idx + 1,
          label: l.label || `ฉบับที่ ${idx + 1}`,
          visibility: l.visibility,
          addedAtThai: l.addedAt ? formatThaiDate(l.addedAt) : null,
        })),
      };
    }),
    ideaSummary: thesis.ideaSummary,
    methodology: thesis.methodology,
    studentNotes: thesis.studentNotes,
    nextAction: thesis.nextAction || "(ยังไม่ได้ระบุ)",
    nextMeeting: thesis.nextMeetingAt
      ? {
          dateThai: formatThaiDateTime(thesis.nextMeetingAt),
          type: getMeetingTypeMeta(thesis.nextMeetingType).label,
          location: thesis.nextMeetingLocation || "",
        }
      : null,
    milestonesCompletedCount: countCompletedMilestones(thesis, milestoneDefs),
    milestonesTotalCount: milestoneDefs.length,
    milestones,
    advisors: advisors.map((a) => a.name),
    coAdvisors: coAdvisors.map((a) => a.name),
    revisionChecklist: thesis.revisionTasks.map((rt) => ({
      chapter: rt.chapter,
      title: rt.title,
      status: rt.status,
      dueDateThai: rt.dueDate ? formatThaiDate(rt.dueDate) : null,
      note: rt.note || "",
    })),
    daysSinceLastUpdate: getDaysSince(thesis.updatedAt),
    lastAdvisorUpdateThai: formatThaiDateTime(thesis.lastAdvisorUpdate),
  };
}

async function runGetMyMeetingsAndComments(actor: AgentActor) {
  const thesis = await prisma.thesisProfile.findUnique({
    where: { studentId: actor.id },
    select: { id: true, titleTh: true },
  });

  if (!thesis) {
    return { hasThesis: false, meetingNotes: [], comments: [] };
  }

  const [meetingNotes, comments] = await Promise.all([
    prisma.meetingNote.findMany({
      where: { thesisId: thesis.id },
      orderBy: { meetingDate: "desc" },
      take: 10,
      include: { author: { select: { name: true, role: true } } },
    }),
    prisma.comment.findMany({
      where: { thesisId: thesis.id, parentId: null },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        author: { select: { name: true, role: true } },
        replies: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { name: true, role: true } } },
        },
      },
    }),
  ]);

  return {
    thesisTitle: thesis.titleTh,
    meetingNotes: meetingNotes.map((n) => ({
      dateThai: formatThaiDateTime(n.meetingDate),
      type: getMeetingTypeMeta(n.meetingType).label,
      author: n.author.name,
      summary: n.summary,
      nextAction: n.nextAction || "",
      snapshotAvg: n.snapshotAvg,
    })),
    comments: comments.map((c) => ({
      dateThai: formatThaiDateTime(c.createdAt),
      category: c.category,
      author: c.author.name,
      content: c.content,
      replies: c.replies.map((r) => ({
        dateThai: formatThaiDateTime(r.createdAt),
        author: r.author.name,
        content: r.content,
      })),
    })),
  };
}

async function runGetCohortOverview(
  actor: AgentActor,
  args: Record<string, unknown>
) {
  const defaultScope = actor.role === "ADMIN" ? "ALL" : "ADVISED";
  const scope = args.scope === "ALL" || args.scope === "ADVISED" ? args.scope : defaultScope;
  const degreeFilter =
    args.degreeLevel === "MASTER" || args.degreeLevel === "DOCTORAL"
      ? args.degreeLevel
      : "ALL";
  const statusFilter =
    typeof args.status === "string" &&
    ["ON_TRACK", "NEEDS_ATTENTION", "AT_RISK", "COMPLETED"].includes(args.status)
      ? args.status
      : "ALL";

  const [theses, settings] = await Promise.all([
    prisma.thesisProfile.findMany({
      where: {
        ...(degreeFilter !== "ALL" ? { degreeLevel: degreeFilter } : {}),
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            studentCode: true,
            degreeLevel: true,
            lastActiveAt: true,
          },
        },
        thesisAdvisors: {
          select: { userId: true, role: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    getSiteSettings(),
  ]);

  const enriched = theses.map((t) => {
    const isAdvisedByMe =
      t.advisorId === actor.id ||
      t.coAdvisorId === actor.id ||
      t.thesisAdvisors.some((ta) => ta.userId === actor.id);
    const avg = calculateAverageProgress(t);
    const milestoneDefs = getMilestonesForDegree(
      t.degreeLevel,
      settings.milestoneDefinitions,
      settings.doctoralMilestoneDefinitions
    );
    const daysSinceUpdate = getDaysSince(t.updatedAt);

    return {
      studentName: t.student.name,
      studentCode: t.student.studentCode || "",
      degreeLevel: t.degreeLevel,
      degreeLabel: getDegreeMeta(t.degreeLevel).short,
      titleTh: t.titleTh,
      status: t.status,
      statusLabel: getStatusMeta(t.status).label,
      averageProgress: avg,
      milestonesCompleted: countCompletedMilestones(t, milestoneDefs),
      milestonesTotal: milestoneDefs.length,
      daysSinceUpdate,
      isInactiveOver14Days: t.status !== "COMPLETED" && daysSinceUpdate >= 14,
      nextAction: t.nextAction || "",
      nextMeetingThai: t.nextMeetingAt
        ? formatThaiDateTime(t.nextMeetingAt)
        : null,
      isAdvisedByMe,
    };
  });

  const filtered =
    scope === "ADVISED" ? enriched.filter((e) => e.isAdvisedByMe) : enriched;

  const masterList = filtered.filter((s) => s.degreeLevel !== "DOCTORAL");
  const doctoralList = filtered.filter((s) => s.degreeLevel === "DOCTORAL");

  const avgOf = (arr: typeof filtered) =>
    arr.length === 0
      ? 0
      : Math.round(
          arr.reduce((sum, x) => sum + x.averageProgress, 0) / arr.length
        );

  return {
    scopeUsed: scope,
    totalStudents: filtered.length,
    masterCount: masterList.length,
    masterAverageProgress: avgOf(masterList),
    doctoralCount: doctoralList.length,
    doctoralAverageProgress: avgOf(doctoralList),
    statusBreakdown: {
      ON_TRACK: filtered.filter((s) => s.status === "ON_TRACK").length,
      NEEDS_ATTENTION: filtered.filter((s) => s.status === "NEEDS_ATTENTION").length,
      AT_RISK: filtered.filter((s) => s.status === "AT_RISK").length,
      COMPLETED: filtered.filter((s) => s.status === "COMPLETED").length,
    },
    inactiveOver14DaysCount: filtered.filter((s) => s.isInactiveOver14Days).length,
    students: filtered.slice(0, 40),
  };
}

async function runGetStudentThesisDetail(
  actor: AgentActor,
  args: Record<string, unknown>
) {
  const query = String(args.query || "").trim().toLowerCase();
  if (!query) {
    return { error: "กรุณาระบุชื่อ รหัสนักศึกษา หรือคำค้นหาของหัวข้อวิทยานิพนธ์" };
  }

  const [allTheses, settings] = await Promise.all([
    prisma.thesisProfile.findMany({
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentCode: true,
            degreeLevel: true,
          },
        },
        advisor: { select: { id: true, name: true, email: true, department: true } },
        coAdvisor: { select: { id: true, name: true, email: true, department: true } },
        thesisAdvisors: {
          include: {
            user: { select: { id: true, name: true, email: true, department: true } },
          },
        },
        meetingNotes: {
          orderBy: { meetingDate: "desc" },
          take: 6,
          include: { author: { select: { name: true, role: true } } },
        },
        comments: {
          where: { parentId: null },
          orderBy: { createdAt: "desc" },
          take: 8,
          include: {
            author: { select: { name: true, role: true } },
            replies: {
              orderBy: { createdAt: "asc" },
              include: { author: { select: { name: true, role: true } } },
            },
          },
        },
        revisionTasks: {
          orderBy: [{ status: "asc" }, { createdAt: "desc" }],
          take: 25,
          select: {
            title: true,
            chapter: true,
            status: true,
            dueDate: true,
            note: true,
          },
        },
      },
    }),
    getSiteSettings(),
  ]);

  const matches = allTheses
    .filter((t) => {
      const hay = [
        t.student.name,
        t.student.studentCode || "",
        t.titleTh,
        t.titleEn || "",
        t.researchArea,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(query);
    })
    .slice(0, 3);

  if (matches.length === 0) {
    return {
      found: 0,
      message: `ไม่พบนักศึกษาหรือหัวข้อวิทยานิพนธ์ที่ตรงกับ "${query}"`,
    };
  }

  return {
    found: matches.length,
    results: matches.map((t) => {
      const milestoneDefs = getMilestonesForDegree(
        t.degreeLevel,
        settings.milestoneDefinitions,
        settings.doctoralMilestoneDefinitions
      );
      const mState = extractMilestoneState(t);
      const chapterNotes = parseChapterNotes(t.chapterNotes);
      // Respect chapter link privacy (PRIVATE links stay hidden even from faculty)
      const safeLinks = applyChapterLinksPrivacy(
        t.chapterLinks,
        t.studentId,
        { id: actor.id, role: actor.role },
        settings.allowPeerLinkSharing
      );
      const { advisors, coAdvisors } = extractThesisAdvisors(t);

      return {
        studentName: t.student.name,
        studentCode: t.student.studentCode || "",
        degreeLevel: getDegreeMeta(t.degreeLevel).full,
        titleTh: t.titleTh,
        titleEn: t.titleEn || null,
        researchArea: t.researchArea,
        status: getStatusMeta(t.status).label,
        averageProgress: calculateAverageProgress(t),
        daysSinceLastUpdate: getDaysSince(t.updatedAt),
        ideaSummary: t.ideaSummary,
        methodology: t.methodology,
        studentNotes: t.studentNotes,
        nextAction: t.nextAction || "(ยังไม่ได้ระบุ)",
        nextMeeting: t.nextMeetingAt
          ? {
              dateThai: formatThaiDateTime(t.nextMeetingAt),
              type: getMeetingTypeMeta(t.nextMeetingType).label,
              location: t.nextMeetingLocation || "",
            }
          : null,
        advisors: advisors.map((a) => a.name),
        coAdvisors: coAdvisors.map((a) => a.name),
        chapters: CHAPTER_LABELS.map((c) => {
          const sharedLinks = safeLinks[c.key]?.items || [];
          return {
            chapter: c.full,
            percent: t[c.key],
            note: chapterNotes[c.key] || "",
            sharedRevisionLinksCount: sharedLinks.length,
            sharedRevisionHistory: sharedLinks.map((l, idx) => ({
              round: idx + 1,
              label: l.label || `ฉบับที่ ${idx + 1}`,
              addedAtThai: l.addedAt ? formatThaiDate(l.addedAt) : null,
            })),
          };
        }),
        milestones: milestoneDefs.map((m) => ({
          label: m.full,
          completed: Boolean(mState[m.key]),
        })),
        recentMeetingNotes: t.meetingNotes.map((n) => ({
          dateThai: formatThaiDateTime(n.meetingDate),
          type: getMeetingTypeMeta(n.meetingType).label,
          author: n.author.name,
          summary: n.summary,
          nextAction: n.nextAction || "",
          snapshotAvg: n.snapshotAvg,
        })),
        recentComments: t.comments.map((c) => ({
          dateThai: formatThaiDateTime(c.createdAt),
          category: c.category,
          author: c.author.name,
          content: c.content,
          replies: c.replies.map((r) => ({
            author: r.author.name,
            content: r.content,
          })),
        })),
        revisionChecklist: t.revisionTasks.map((rt) => ({
          chapter: rt.chapter,
          title: rt.title,
          status: rt.status,
          dueDateThai: rt.dueDate ? formatThaiDate(rt.dueDate) : null,
          note: rt.note || "",
        })),
      };
    }),
  };
}

async function runGetUpcomingMeetings(
  actor: AgentActor,
  args: Record<string, unknown>
) {
  const defaultScope = actor.role === "ADMIN" ? "ALL" : "ADVISED";
  const scope = args.scope === "ALL" || args.scope === "ADVISED" ? args.scope : defaultScope;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const theses = await prisma.thesisProfile.findMany({
    where: {
      nextMeetingAt: { gte: startOfToday },
    },
    include: {
      student: { select: { name: true, studentCode: true } },
      thesisAdvisors: { select: { userId: true } },
    },
    orderBy: { nextMeetingAt: "asc" },
    take: 50,
  });

  const filtered = theses.filter((t) => {
    if (scope === "ALL") return true;
    return (
      t.advisorId === actor.id ||
      t.coAdvisorId === actor.id ||
      t.thesisAdvisors.some((ta) => ta.userId === actor.id)
    );
  });

  return {
    scopeUsed: scope,
    totalUpcoming: filtered.length,
    meetings: filtered.slice(0, 25).map((t) => ({
      studentName: t.student.name,
      studentCode: t.student.studentCode || "",
      degreeLabel: getDegreeMeta(t.degreeLevel).short,
      titleTh: t.titleTh,
      meetingDateThai: t.nextMeetingAt ? formatThaiDateTime(t.nextMeetingAt) : "-",
      meetingType: getMeetingTypeMeta(t.nextMeetingType).label,
      location: t.nextMeetingLocation || "",
      nextAction: t.nextAction || "",
      averageProgress: calculateAverageProgress(t),
    })),
  };
}

async function runSearchAnnouncements(
  actor: AgentActor,
  args: Record<string, unknown>
) {
  const query = String(args.query || "").trim().toLowerCase();
  const category =
    typeof args.category === "string" &&
    ["ANNOUNCEMENT", "FORM", "RESOURCE", "SCHEDULE"].includes(args.category)
      ? args.category
      : undefined;

  const rows = await prisma.announcement.findMany({
    where: {
      ...(category ? { category } : {}),
      // Strict Degree Isolation for students
      ...(actor.role === "STUDENT"
        ? { targetDegree: { in: ["ALL", actor.degreeLevel] } }
        : {}),
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 30,
    include: {
      author: { select: { name: true } },
    },
  });

  const filtered = query
    ? rows.filter((a) =>
        `${a.title} ${a.description} ${a.urlLabel || ""}`
          .toLowerCase()
          .includes(query)
      )
    : rows;

  return {
    total: filtered.length,
    announcements: filtered.slice(0, 12).map((a) => ({
      title: a.title,
      category: a.category,
      targetDegree: a.targetDegree,
      isPinned: a.isPinned,
      description: a.description,
      url: a.url || null,
      urlLabel: a.urlLabel || null,
      author: a.author.name,
      createdAtThai: formatThaiDateTime(a.createdAt),
    })),
  };
}

async function runSearchMentorQA(
  actor: AgentActor,
  args: Record<string, unknown>
) {
  const query = String(args.query || "").trim().toLowerCase();
  const chapter =
    typeof args.chapter === "string" &&
    [
      "GENERAL",
      "chapter1",
      "chapter2",
      "chapter3",
      "chapter4",
      "chapter5",
    ].includes(args.chapter)
      ? args.chapter
      : undefined;

  const questions = await prisma.mentorQuestion.findMany({
    where: {
      ...(chapter ? { chapter } : {}),
      // Strict Degree Isolation for students
      ...(actor.role === "STUDENT" ? { degreeLevel: actor.degreeLevel } : {}),
    },
    orderBy: [{ status: "desc" }, { createdAt: "desc" }],
    take: 25,
    include: {
      answers: {
        orderBy: [{ isBest: "desc" }, { createdAt: "asc" }],
        take: 3,
        include: { mentor: { select: { name: true } } },
      },
    },
  });

  const filtered = query
    ? questions.filter((q) => {
        const hay = [
          q.title,
          q.content,
          ...q.answers.map((a) => a.content),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(query);
      })
    : questions;

  return {
    total: filtered.length,
    questions: filtered.slice(0, 8).map((q) => ({
      title: q.title,
      chapter: q.chapter,
      status: q.status,
      degreeLevel: q.degreeLevel,
      content: q.content,
      answers: q.answers.map((a) => ({
        mentorName: a.mentor.name,
        isBest: a.isBest,
        content: a.content,
      })),
    })),
  };
}

async function runSearchResearchLibrary(
  actor: AgentActor,
  args: Record<string, unknown>
) {
  const query = String(args.query || "").trim().toLowerCase();
  const scope =
    args.scope === "MY" || args.scope === "SHARED" ? args.scope : "ALL";

  const sharedCondition =
    actor.role === "STUDENT"
      ? actor.degreeLevel === "DOCTORAL"
        ? { isShared: true, shareToDoctoral: true }
        : { isShared: true, shareToMaster: true }
      : {
          isShared: true,
          OR: [{ shareToMaster: true }, { shareToDoctoral: true }],
        };

  const where =
    scope === "MY"
      ? { ownerId: actor.id }
      : scope === "SHARED"
      ? sharedCondition
      : { OR: [{ ownerId: actor.id }, sharedCondition] };

  const rows = await prisma.researchLibraryItem.findMany({
    where,
    include: { owner: { select: { name: true, role: true, degreeLevel: true } } },
    orderBy: [{ updatedAt: "desc" }],
    take: 40,
  });

  const filtered = query
    ? rows.filter((item) =>
        [
          item.title,
          item.authorsYear,
          item.tags,
          item.summary,
          item.owner.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query)
      )
    : rows;

  return {
    scopeUsed: scope,
    total: filtered.length,
    items: filtered.slice(0, 12).map((item) => ({
      title: item.title,
      url: item.url,
      authorsYear: item.authorsYear || null,
      category: item.category,
      tags: item.tags || "",
      summary: item.summary || "",
      source: item.ownerId === actor.id ? "ห้องสมุดส่วนตัวของคุณ" : `ส่วนกลาง (แชร์โดย ${item.owner.name})`,
      isShared: item.isShared,
      addedDateThai: formatThaiDate(item.createdAt),
    })),
  };
}
