import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { pruneExpiredChatMessages } from "@/lib/chat-cleanup";
import { checkAiBurstRateLimit } from "@/lib/rate-limit";
import { touchUserPresence } from "@/lib/presence";
import {
  checkSystemDailyTokenLimit,
  getGeminiConfig,
  getUserAiQuotaStatus,
  recordAiUsageLog,
  runThesisAiAgent,
} from "@/lib/ai-agent";
import { AI_CONTACT_ID } from "@/lib/ai-agent-shared";
import type { DegreeLevel, UserRole } from "@/types/thesis";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function mapAiMessageToChatItem(
  m: { id: string; userId: string; role: string; content: string; createdAt: Date },
  userId: string
) {
  const isUser = m.role === "USER";
  return {
    id: m.id,
    senderId: isUser ? userId : AI_CONTACT_ID,
    receiverId: isUser ? AI_CONTACT_ID : userId,
    content: m.content,
    attachmentUrl: null,
    attachmentLabel: null,
    readAt: m.createdAt.toISOString(),
    createdAt: m.createdAt.toISOString(),
  };
}

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings, pruneResult, rows] = await Promise.all([
    getSiteSettings(),
    pruneExpiredChatMessages(false),
    prisma.aiChatMessage.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "asc" },
      take: 120,
      select: {
        id: true,
        userId: true,
        role: true,
        content: true,
        createdAt: true,
      },
    }),
  ]);

  const gemini = getGeminiConfig();
  const quota = await getUserAiQuotaStatus(
    session.id,
    settings.aiAgentDailyLimit
  );

  return NextResponse.json({
    enabled: settings.aiAgentEnabled,
    configured: gemini.configured,
    dailyLimit: quota.dailyLimit,
    usedToday: quota.usedToday,
    remainingToday: quota.remainingToday,
    retentionDays: pruneResult.retentionDays,
    messages: rows.map((m) => mapAiMessageToChatItem(m, session.id)),
  });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSiteSettings();
  if (!settings.aiAgentEnabled) {
    return NextResponse.json(
      { error: "ผู้ดูแลระบบปิดใช้งาน Thesis AI Assistant ชั่วคราว" },
      { status: 403 }
    );
  }

  const gemini = getGeminiConfig();
  if (!gemini.configured) {
    return NextResponse.json(
      {
        error:
          "ระบบผู้ช่วยวิจัย AI ยังไม่พร้อมใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ",
      },
      { status: 503 }
    );
  }

  const burst = checkAiBurstRateLimit(session.id);
  if (!burst.allowed) {
    return NextResponse.json(
      {
        error: `คุณส่งคำถามถี่เกินไป กรุณารออีกประมาณ ${burst.retryAfterSeconds} วินาทีแล้วลองใหม่ครับ`,
      },
      { status: 429 }
    );
  }

  const quota = await getUserAiQuotaStatus(
    session.id,
    settings.aiAgentDailyLimit
  );
  if (quota.exceeded) {
    return NextResponse.json(
      {
        error: `คุณใช้งานโควต้า AI ครบ ${quota.dailyLimit} ครั้งต่อวันแล้ว สามารถกลับมาใช้งานใหม่ได้ในวันพรุ่งนี้ (เวลา 00:00 น.)`,
      },
      { status: 429 }
    );
  }

  const sysCap = await checkSystemDailyTokenLimit(settings.aiDailyTokenLimit);
  if (sysCap.exceeded) {
    return NextResponse.json(
      {
        error:
          "ขณะนี้โควต้าการใช้งาน AI รายวันของระบบครบตามกำหนดแล้ว สามารถกลับมาใช้งานใหม่ได้ในวันพรุ่งนี้ (เวลา 00:00 น.)",
      },
      { status: 429 }
    );
  }

  let content = "";
  try {
    const body = await request.json();
    content = String(body.content || "").trim().slice(0, 4000);
  } catch {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }

  if (!content) {
    return NextResponse.json(
      { error: "กรุณาพิมพ์คำถามหรือข้อความที่ต้องการให้ AI ช่วยเหลือ" },
      { status: 400 }
    );
  }

  const [dbUser, recentRows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        degreeLevel: true,
        studentCode: true,
        department: true,
      },
    }),
    prisma.aiChatMessage.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { role: true, content: true },
    }),
  ]);

  if (!dbUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const history = recentRows
    .reverse()
    .map((r) => ({
      role: (r.role === "USER" ? "USER" : "ASSISTANT") as "USER" | "ASSISTANT",
      content: r.content,
    }));

  const savedUserMsg = await prisma.aiChatMessage.create({
    data: {
      userId: dbUser.id,
      role: "USER",
      content,
    },
  });

  touchUserPresence(dbUser.id).catch(() => {});

  const encoder = new TextEncoder();
  const actor = {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role as UserRole,
    degreeLevel: (dbUser.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    studentCode: dbUser.studentCode,
    department: dbUser.department,
  };

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // stream already closed
        }
      };

      sendEvent("user_message", {
        message: mapAiMessageToChatItem(savedUserMsg, dbUser.id),
      });

      let receivedAnyDelta = false;
      try {
        const result = await runThesisAiAgent({
          actor,
          siteName: settings.siteName,
          customPrompt: settings.aiAgentCustomPrompt,
          history,
          userMessage: content,
          signal: request.signal,
          callbacks: {
            onStatus: (label) => sendEvent("status", { text: label }),
            onDelta: (chunk) => {
              receivedAnyDelta = true;
              sendEvent("delta", { text: chunk });
            },
          },
        });

        const [savedAiMsg] = await Promise.all([
          prisma.aiChatMessage.create({
            data: {
              userId: dbUser.id,
              role: "ASSISTANT",
              content: result.text,
              model: result.model,
            },
          }),
          recordAiUsageLog({
            userId: dbUser.id,
            feature: "CHAT",
            usage: result.usage,
          }),
        ]);

        const updatedQuota = await getUserAiQuotaStatus(
          dbUser.id,
          settings.aiAgentDailyLimit
        );

        sendEvent("done", {
          message: mapAiMessageToChatItem(savedAiMsg, dbUser.id),
          quota: {
            dailyLimit: updatedQuota.dailyLimit,
            usedToday: updatedQuota.usedToday,
            remainingToday: updatedQuota.remainingToday,
          },
        });
      } catch (err) {
        const code = err instanceof Error ? err.message : "UNKNOWN";
        console.error("AI chat stream error:", err);

        // Refund user message if Gemini failed before producing any text
        if (!receivedAnyDelta) {
          await prisma.aiChatMessage
            .delete({ where: { id: savedUserMsg.id } })
            .catch(() => {});
        }

        let friendly =
          "เกิดข้อผิดพลาดระหว่างเชื่อมต่อระบบ AI กรุณาลองใหม่อีกครั้งครับ";
        if (code === "GEMINI_NOT_CONFIGURED") {
          friendly =
            "ระบบผู้ช่วยวิจัย AI ยังไม่พร้อมใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ";
        } else if (code === "GEMINI_RATE_LIMITED") {
          friendly =
            "ระบบ AI มีผู้ใช้งานหนาแน่นชั่วคราว กรุณารอสักครู่แล้วลองส่งใหม่ครับ";
        } else if (code === "GEMINI_AUTH_ERROR") {
          friendly =
            "ไม่สามารถเชื่อมต่อระบบ AI ได้ชั่วคราว กรุณาติดต่อผู้ดูแลระบบ";
        }

        sendEvent("error", {
          error: friendly,
          refundedUserMessageId: !receivedAnyDelta ? savedUserMsg.id : null,
        });
      } finally {
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function DELETE(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const messageId = request.nextUrl.searchParams.get("messageId")?.trim();
  if (messageId) {
    await prisma.aiChatMessage.deleteMany({
      where: {
        id: messageId,
        userId: session.id,
      },
    });
    return NextResponse.json({ ok: true, deletedId: messageId });
  }

  const result = await prisma.aiChatMessage.deleteMany({
    where: { userId: session.id },
  });

  return NextResponse.json({ ok: true, deletedCount: result.count });
}
