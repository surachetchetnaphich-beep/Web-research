import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  applyChapterLinksPrivacy,
  applyPeerLinkPrivacy,
  calculateAverageProgress,
  clampPercentage,
  extractMilestoneState,
  extractThesisAdvisors,
  mergeChapterLinks,
  mergeChapterNotes,
  normalizeAdvisorIdLists,
  normalizeSafeHttpUrl,
  parseChapterLinks,
  parseChapterNotes,
} from "@/lib/thesis-utils";

const VALID_THESIS_STATUSES = [
  "ON_TRACK",
  "NEEDS_ATTENTION",
  "AT_RISK",
  "COMPLETED",
];

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const thesis = await prisma.thesisProfile.findUnique({
    where: { id },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          email: true,
          studentCode: true,
          department: true,
          avatarUrl: true,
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
          author: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
        },
        orderBy: { meetingDate: "desc" },
      },
      comments: {
        where: { parentId: null },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
          replies: {
            include: {
              author: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!thesis) {
    return NextResponse.json(
      { error: "ไม่พบข้อมูลวิทยานิพนธ์" },
      { status: 404 }
    );
  }

  // Strict degree-level isolation for students (MASTER cannot view DOCTORAL and vice versa)
  if (session.role === "STUDENT") {
    const dbMe = await prisma.user.findUnique({
      where: { id: session.id },
      select: { degreeLevel: true },
    });
    const myDegree = dbMe?.degreeLevel || "MASTER";
    if (thesis.degreeLevel !== myDegree) {
      return NextResponse.json(
        { error: "คุณไม่มีสิทธิ์เข้าถึงข้อมูลของนักศึกษาต่างระดับหลักสูตร" },
        { status: 403 }
      );
    }
  }

  const settings = await getSiteSettings();
  const { thesisAdvisors: rawLinks, ...thesisRest } = thesis;
  const adv = extractThesisAdvisors({
    advisor: thesis.advisor,
    coAdvisor: thesis.coAdvisor,
    thesisAdvisors: rawLinks,
  });

  return NextResponse.json({
    thesis: {
      ...applyPeerLinkPrivacy(thesisRest, session, settings.allowPeerLinkSharing),
      advisor: adv.advisor,
      coAdvisor: adv.coAdvisor,
      advisors: adv.advisors,
      coAdvisors: adv.coAdvisors,
      milestoneState: extractMilestoneState(thesis),
      chapterNotes: parseChapterNotes(thesis.chapterNotes),
      chapterLinks: applyChapterLinksPrivacy(
        thesis.chapterLinks,
        thesis.studentId,
        session,
        settings.allowPeerLinkSharing
      ),
      averageProgress: calculateAverageProgress(thesis),
    },
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.thesisProfile.findUnique({
    where: { id },
    include: {
      student: true,
      thesisAdvisors: {
        select: { userId: true, role: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "ไม่พบข้อมูลวิทยานิพนธ์" },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();

    // Role: STUDENT — can ONLY edit their own profile/notes/idea/methodology; CANNOT edit % progress
    if (session.role === "STUDENT") {
      if (existing.studentId !== session.id) {
        return NextResponse.json(
          { error: "คุณสามารถแก้ไขได้เฉพาะข้อมูลวิทยานิพนธ์ของตนเองเท่านั้น" },
          { status: 403 }
        );
      }

      const forbiddenKeys = [
        "chapter1",
        "chapter2",
        "chapter3",
        "chapter4",
        "chapter5",
        "milestoneProposal",
        "milestoneIrb",
        "milestoneEnglish",
        "milestonePublication",
        "milestoneDefense",
        "milestoneFinalBook",
        "milestoneState",
        "nextAction",
        "nextMeetingAt",
        "nextMeetingType",
        "nextMeetingLocation",
        "isFeatured",
        "featuredNote",
        "degreeLevel",
        "status",
        "advisorId",
        "coAdvisorId",
        "advisorIds",
        "coAdvisorIds",
        "meetingNoteSummary",
      ];
      if (forbiddenKeys.some((k) => k in body)) {
        return NextResponse.json(
          { error: "นักศึกษาไม่สามารถแก้ไขเปอร์เซ็นต์ความคืบหน้า เกณฑ์จบ หรือข้อมูลส่วนของอาจารย์ได้" },
          { status: 403 }
        );
      }

      const manuscript =
        "manuscriptUrl" in body
          ? normalizeSafeHttpUrl(body.manuscriptUrl)
          : { url: existing.manuscriptUrl };
      const slides =
        "slidesUrl" in body
          ? normalizeSafeHttpUrl(body.slidesUrl)
          : { url: existing.slidesUrl };
      const repository =
        "repositoryUrl" in body
          ? normalizeSafeHttpUrl(body.repositoryUrl)
          : { url: existing.repositoryUrl };
      if (manuscript.error || slides.error || repository.error) {
        return NextResponse.json(
          { error: manuscript.error || slides.error || repository.error },
          { status: 400 }
        );
      }

      let nextChapterLinksRaw = existing.chapterLinks;
      if (body.chapterLinks !== undefined) {
        const mergedLinks = mergeChapterLinks(
          existing.chapterLinks,
          body.chapterLinks
        );
        if (mergedLinks.error) {
          return NextResponse.json(
            { error: mergedLinks.error },
            { status: 400 }
          );
        }
        nextChapterLinksRaw = JSON.stringify(mergedLinks.links);
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (typeof body.name === "string" && body.name.trim()) {
          await tx.user.update({
            where: { id: existing.studentId },
            data: { name: body.name.trim() },
          });
        }

        return tx.thesisProfile.update({
          where: { id },
          data: {
            titleTh:
              typeof body.titleTh === "string" && body.titleTh.trim()
                ? body.titleTh.trim()
                : existing.titleTh,
            titleEn:
              typeof body.titleEn === "string"
                ? body.titleEn.trim() || null
                : existing.titleEn,
            researchArea:
              typeof body.researchArea === "string" && body.researchArea.trim()
                ? body.researchArea.trim()
                : existing.researchArea,
            ideaSummary:
              typeof body.ideaSummary === "string"
                ? body.ideaSummary.trim()
                : existing.ideaSummary,
            methodology:
              typeof body.methodology === "string"
                ? body.methodology.trim()
                : existing.methodology,
            studentNotes:
              typeof body.studentNotes === "string"
                ? body.studentNotes
                : existing.studentNotes,
            chapterNotes:
              body.chapterNotes !== undefined
                ? JSON.stringify(
                    mergeChapterNotes(existing.chapterNotes, body.chapterNotes)
                  )
                : existing.chapterNotes,
            chapterLinks: nextChapterLinksRaw,
            manuscriptUrl: manuscript.url,
            slidesUrl: slides.url,
            repositoryUrl: repository.url,
            shareLinksWithPeers:
              typeof body.shareLinksWithPeers === "boolean"
                ? body.shareLinksWithPeers
                : existing.shareLinksWithPeers,
          },
          include: {
            student: {
              select: {
                id: true,
                name: true,
                email: true,
                studentCode: true,
                department: true,
                avatarUrl: true,
              },
            },
            advisor: {
              select: { id: true, name: true, email: true, department: true },
            },
            coAdvisor: {
              select: { id: true, name: true, email: true, department: true },
            },
            thesisAdvisors: {
              include: {
                user: {
                  select: { id: true, name: true, email: true, department: true },
                },
              },
              orderBy: { createdAt: "asc" },
            },
            meetingNotes: {
              include: { author: { select: { id: true, name: true, role: true } } },
              orderBy: { meetingDate: "desc" },
            },
            comments: {
              include: { author: { select: { id: true, name: true, role: true } } },
              orderBy: { createdAt: "desc" },
            },
            _count: {
              select: { comments: true, meetingNotes: true },
            },
          },
        });
      });

      const { thesisAdvisors: stLinks, ...stRest } = updated;
      const stAdv = extractThesisAdvisors({
        advisor: updated.advisor,
        coAdvisor: updated.coAdvisor,
        thesisAdvisors: stLinks,
      });

      return NextResponse.json({
        thesis: {
          ...stRest,
          advisor: stAdv.advisor,
          coAdvisor: stAdv.coAdvisor,
          advisors: stAdv.advisors,
          coAdvisors: stAdv.coAdvisors,
          milestoneState: extractMilestoneState(updated),
          chapterNotes: parseChapterNotes(updated.chapterNotes),
          chapterLinks: parseChapterLinks(updated.chapterLinks),
          averageProgress: calculateAverageProgress(updated),
        },
      });
    }

    // ADMIN and ADVISOR can update any thesis; CO_ADVISOR can update progress for students under their supervision
    const isSupervisedCoAdvisor =
      session.role === "CO_ADVISOR" &&
      (existing.coAdvisorId === session.id ||
        existing.advisorId === session.id ||
        existing.thesisAdvisors.some((ta) => ta.userId === session.id));

    if (!isAdvisorOrAdmin(session.role) && !isSupervisedCoAdvisor) {
      return NextResponse.json(
        {
          error:
            session.role === "CO_ADVISOR"
              ? "คุณสามารถอัปเดตความคืบหน้าได้เฉพาะนักศึกษาที่อยู่ในการดูแลของตนเองเท่านั้น"
              : "คุณไม่มีสิทธิ์แก้ไขข้อมูลความคืบหน้าวิทยานิพนธ์",
        },
        { status: 403 }
      );
    }

    const canManageAccountFields = isAdvisorOrAdmin(session.role);

    const nextChapters = {
      chapter1:
        body.chapter1 !== undefined
          ? clampPercentage(body.chapter1)
          : existing.chapter1,
      chapter2:
        body.chapter2 !== undefined
          ? clampPercentage(body.chapter2)
          : existing.chapter2,
      chapter3:
        body.chapter3 !== undefined
          ? clampPercentage(body.chapter3)
          : existing.chapter3,
      chapter4:
        body.chapter4 !== undefined
          ? clampPercentage(body.chapter4)
          : existing.chapter4,
      chapter5:
        body.chapter5 !== undefined
          ? clampPercentage(body.chapter5)
          : existing.chapter5,
    };

    const manuscript =
      "manuscriptUrl" in body
        ? normalizeSafeHttpUrl(body.manuscriptUrl)
        : { url: existing.manuscriptUrl };
    const slides =
      "slidesUrl" in body
        ? normalizeSafeHttpUrl(body.slidesUrl)
        : { url: existing.slidesUrl };
    const repository =
      "repositoryUrl" in body
        ? normalizeSafeHttpUrl(body.repositoryUrl)
        : { url: existing.repositoryUrl };
    if (manuscript.error || slides.error || repository.error) {
      return NextResponse.json(
        { error: manuscript.error || slides.error || repository.error },
        { status: 400 }
      );
    }

    const mergedMilestoneState = extractMilestoneState(existing);
    if (
      body.milestoneState &&
      typeof body.milestoneState === "object" &&
      !Array.isArray(body.milestoneState)
    ) {
      for (const [k, v] of Object.entries(body.milestoneState)) {
        mergedMilestoneState[k] = Boolean(v);
      }
    }
    if (typeof body.milestoneProposal === "boolean")
      mergedMilestoneState.milestoneProposal = body.milestoneProposal;
    if (typeof body.milestoneIrb === "boolean")
      mergedMilestoneState.milestoneIrb = body.milestoneIrb;
    if (typeof body.milestoneEnglish === "boolean")
      mergedMilestoneState.milestoneEnglish = body.milestoneEnglish;
    if (typeof body.milestonePublication === "boolean")
      mergedMilestoneState.milestonePublication = body.milestonePublication;
    if (typeof body.milestoneDefense === "boolean")
      mergedMilestoneState.milestoneDefense = body.milestoneDefense;
    if (typeof body.milestoneFinalBook === "boolean")
      mergedMilestoneState.milestoneFinalBook = body.milestoneFinalBook;

    const shouldUpdateAdvisors =
      canManageAccountFields &&
      ("advisorIds" in body ||
        "coAdvisorIds" in body ||
        "advisorId" in body ||
        "coAdvisorId" in body);

    const existingMainIds =
      existing.thesisAdvisors.length > 0
        ? existing.thesisAdvisors
            .filter((ta) => ta.role === "MAIN")
            .map((ta) => ta.userId)
        : existing.advisorId
        ? [existing.advisorId]
        : [];
    const existingCoIds =
      existing.thesisAdvisors.length > 0
        ? existing.thesisAdvisors
            .filter((ta) => ta.role === "CO")
            .map((ta) => ta.userId)
        : existing.coAdvisorId
        ? [existing.coAdvisorId]
        : [];

    const normalizedAdvisors = shouldUpdateAdvisors
      ? normalizeAdvisorIdLists({
          advisorIds:
            "advisorIds" in body
              ? body.advisorIds
              : "advisorId" in body
              ? body.advisorId
                ? [String(body.advisorId)]
                : []
              : existingMainIds,
          coAdvisorIds:
            "coAdvisorIds" in body
              ? body.coAdvisorIds
              : "coAdvisorId" in body
              ? body.coAdvisorId
                ? [String(body.coAdvisorId)]
                : []
              : existingCoIds,
        })
      : null;

    const newAvg = calculateAverageProgress(nextChapters);
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const userUpdateData: {
        name?: string;
        email?: string;
        studentCode?: string | null;
        degreeLevel?: string;
        passwordHash?: string;
      } = {};

      if (canManageAccountFields) {
        if (body.degreeLevel === "MASTER" || body.degreeLevel === "DOCTORAL") {
          userUpdateData.degreeLevel = body.degreeLevel;
        }

        if (typeof body.name === "string" && body.name.trim()) {
          userUpdateData.name = body.name.trim();
        }
        if (
          typeof body.email === "string" &&
          body.email.trim().toLowerCase() !== existing.student.email
        ) {
          const normalizedEmail = body.email.trim().toLowerCase();
          const duplicate = await tx.user.findUnique({
            where: { email: normalizedEmail },
          });
          if (duplicate) {
            throw new Error("DUPLICATE_EMAIL");
          }
          userUpdateData.email = normalizedEmail;
        }
        if (body.studentCode !== undefined) {
          userUpdateData.studentCode = String(body.studentCode || "").trim() || null;
        }
        if (typeof body.newPassword === "string" && body.newPassword.trim().length >= 6) {
          userUpdateData.passwordHash = await bcrypt.hash(body.newPassword.trim(), 10);
        }

        if (Object.keys(userUpdateData).length > 0) {
          await tx.user.update({
            where: { id: existing.studentId },
            data: userUpdateData,
          });
        }
      }

      const thesis = await tx.thesisProfile.update({
        where: { id },
        data: {
          ...nextChapters,
          degreeLevel:
            canManageAccountFields &&
            (body.degreeLevel === "MASTER" || body.degreeLevel === "DOCTORAL")
              ? body.degreeLevel
              : existing.degreeLevel,
          titleTh:
            typeof body.titleTh === "string" && body.titleTh.trim()
              ? body.titleTh.trim()
              : existing.titleTh,
          titleEn:
            body.titleEn !== undefined
              ? String(body.titleEn || "").trim() || null
              : existing.titleEn,
          researchArea:
            typeof body.researchArea === "string" && body.researchArea.trim()
              ? body.researchArea.trim()
              : existing.researchArea,
          ideaSummary:
            typeof body.ideaSummary === "string"
              ? body.ideaSummary.trim()
              : existing.ideaSummary,
          methodology:
            typeof body.methodology === "string"
              ? body.methodology.trim()
              : existing.methodology,
          manuscriptUrl: manuscript.url,
          slidesUrl: slides.url,
          repositoryUrl: repository.url,
          shareLinksWithPeers:
            typeof body.shareLinksWithPeers === "boolean"
              ? body.shareLinksWithPeers
              : existing.shareLinksWithPeers,
          milestoneProposal: Boolean(mergedMilestoneState.milestoneProposal),
          milestoneIrb: Boolean(mergedMilestoneState.milestoneIrb),
          milestoneEnglish: Boolean(mergedMilestoneState.milestoneEnglish),
          milestonePublication: Boolean(mergedMilestoneState.milestonePublication),
          milestoneDefense: Boolean(mergedMilestoneState.milestoneDefense),
          milestoneFinalBook: Boolean(mergedMilestoneState.milestoneFinalBook),
          milestoneState: JSON.stringify(mergedMilestoneState),
          chapterNotes:
            body.chapterNotes !== undefined
              ? JSON.stringify(
                  mergeChapterNotes(existing.chapterNotes, body.chapterNotes)
                )
              : existing.chapterNotes,
          nextAction:
            typeof body.nextAction === "string"
              ? body.nextAction.trim()
              : existing.nextAction,
          nextMeetingAt:
            "nextMeetingAt" in body
              ? body.nextMeetingAt &&
                !Number.isNaN(new Date(body.nextMeetingAt).getTime())
                ? new Date(body.nextMeetingAt)
                : null
              : existing.nextMeetingAt,
          nextMeetingType:
            "nextMeetingType" in body
              ? body.nextMeetingType === "IN_CLASS" ||
                body.nextMeetingType === "ONLINE"
                ? String(body.nextMeetingType)
                : null
              : existing.nextMeetingType,
          nextMeetingLocation:
            "nextMeetingLocation" in body
              ? String(body.nextMeetingLocation || "").trim() || null
              : existing.nextMeetingLocation,
          isFeatured:
            typeof body.isFeatured === "boolean"
              ? body.isFeatured
              : existing.isFeatured,
          featuredNote:
            "featuredNote" in body
              ? String(body.featuredNote || "").trim() || null
              : existing.featuredNote,
          status:
            typeof body.status === "string" &&
            VALID_THESIS_STATUSES.includes(body.status)
              ? body.status
              : existing.status,
          advisorId: normalizedAdvisors
            ? normalizedAdvisors.primaryAdvisorId
            : existing.advisorId,
          coAdvisorId: normalizedAdvisors
            ? normalizedAdvisors.primaryCoAdvisorId
            : existing.coAdvisorId,
          lastAdvisorUpdate: now,
        },
      });

      if (normalizedAdvisors) {
        await tx.thesisAdvisor.deleteMany({
          where: { thesisId: id },
        });
        const newLinks = [
          ...normalizedAdvisors.advisorIds.map((userId) => ({
            thesisId: id,
            userId,
            role: "MAIN",
          })),
          ...normalizedAdvisors.coAdvisorIds.map((userId) => ({
            thesisId: id,
            userId,
            role: "CO",
          })),
        ];
        if (newLinks.length > 0) {
          await tx.thesisAdvisor.createMany({
            data: newLinks,
            skipDuplicates: true,
          });
        }
      }

      if (
        typeof body.meetingNoteSummary === "string" &&
        body.meetingNoteSummary.trim().length > 0
      ) {
        const parsedNoteDate =
          body.meetingNoteDate &&
          !Number.isNaN(new Date(body.meetingNoteDate).getTime())
            ? new Date(body.meetingNoteDate)
            : now;
        const meetingNoteType =
          body.meetingNoteType === "ONLINE" ? "ONLINE" : "IN_CLASS";

        await tx.meetingNote.create({
          data: {
            thesisId: thesis.id,
            authorId: session.id,
            meetingDate: parsedNoteDate,
            meetingType: meetingNoteType,
            summary: body.meetingNoteSummary.trim(),
            nextAction: thesis.nextAction || null,
            snapshotAvg: newAvg,
          },
        });
      }

      return tx.thesisProfile.findUniqueOrThrow({
        where: { id },
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              studentCode: true,
              department: true,
              avatarUrl: true,
            },
          },
          advisor: {
            select: { id: true, name: true, email: true, department: true },
          },
          coAdvisor: {
            select: { id: true, name: true, email: true, department: true },
          },
          thesisAdvisors: {
            include: {
              user: {
                select: { id: true, name: true, email: true, department: true },
              },
            },
            orderBy: { createdAt: "asc" },
          },
          meetingNotes: {
            include: { author: { select: { id: true, name: true, role: true } } },
            orderBy: { meetingDate: "desc" },
          },
          comments: {
            include: { author: { select: { id: true, name: true, role: true } } },
            orderBy: { createdAt: "desc" },
          },
          _count: {
            select: { comments: true, meetingNotes: true },
          },
        },
      });
    });

    const settings = await getSiteSettings();
    const { thesisAdvisors: updatedLinks, ...updatedRest } = updated;
    const updatedAdv = extractThesisAdvisors({
      advisor: updated.advisor,
      coAdvisor: updated.coAdvisor,
      thesisAdvisors: updatedLinks,
    });

    return NextResponse.json({
      thesis: {
        ...updatedRest,
        advisor: updatedAdv.advisor,
        coAdvisor: updatedAdv.coAdvisor,
        advisors: updatedAdv.advisors,
        coAdvisors: updatedAdv.coAdvisors,
        milestoneState: extractMilestoneState(updated),
        chapterNotes: parseChapterNotes(updated.chapterNotes),
        chapterLinks: applyChapterLinksPrivacy(
          updated.chapterLinks,
          updated.studentId,
          session,
          settings.allowPeerLinkSharing
        ),
        averageProgress: calculateAverageProgress(updated),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "DUPLICATE_EMAIL") {
      return NextResponse.json(
        { error: "อีเมลนี้ถูกใช้งานแล้วในระบบ" },
        { status: 409 }
      );
    }
    console.error("Update thesis error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกข้อมูลได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdvisorOrAdmin(session.role)) {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบหรืออาจารย์ที่ปรึกษาหลักเท่านั้นที่สามารถลบนักศึกษาได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const thesis = await prisma.thesisProfile.findUnique({ where: { id } });
  if (!thesis) {
    return NextResponse.json(
      { error: "ไม่พบข้อมูลนักศึกษา" },
      { status: 404 }
    );
  }

  await prisma.user.delete({ where: { id: thesis.studentId } });

  return NextResponse.json({ success: true });
}
