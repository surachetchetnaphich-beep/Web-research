"use client";

import { Award, Crown } from "lucide-react";
import type { ThesisMentorInfo } from "@/types/thesis";

interface MentorBadgeProps {
  mentorInfo?: ThesisMentorInfo | null;
  size?: "xs" | "sm";
  showBestCount?: boolean;
}

export default function MentorBadge({
  mentorInfo,
  size = "xs",
  showBestCount = false,
}: MentorBadgeProps) {
  if (!mentorInfo || !mentorInfo.isMentor) return null;

  const isSmall = size === "sm";

  if (mentorInfo.isBestMentor) {
    return (
      <span
        title={`The Best Mentor — ได้รับเลือกคำแนะนำที่เป็นประโยชน์สูงสุด ${mentorInfo.bestAnswerCount} ครั้ง`}
        className={`inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-400 font-extrabold text-amber-950 shadow-sm shrink-0 ${
          isSmall ? "px-2.5 py-0.5 text-xs" : "px-2 py-0 text-[10px]"
        }`}
      >
        <Crown className={isSmall ? "h-3.5 w-3.5" : "h-2.5 w-2.5"} />
        The Best Mentor
        {showBestCount && mentorInfo.bestAnswerCount > 0 && (
          <span className="ml-0.5 rounded-full bg-amber-950/15 px-1.5 py-0 text-[9px] tabular-nums">
            {mentorInfo.bestAnswerCount}
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      title={
        mentorInfo.bestAnswerCount > 0
          ? `Mentor พี่เลี้ยงวิจัย (คำตอบยอดเยี่ยม ${mentorInfo.bestAnswerCount} ครั้ง)`
          : "Mentor พี่เลี้ยงวิจัย — พร้อมให้คำแนะนำเพื่อนในกลุ่ม"
      }
      className={`inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-100 font-bold text-violet-800 shrink-0 ${
        isSmall ? "px-2.5 py-0.5 text-xs" : "px-2 py-0 text-[10px]"
      }`}
    >
      <Award className={isSmall ? "h-3.5 w-3.5" : "h-2.5 w-2.5"} />
      Mentor
      {showBestCount && mentorInfo.bestAnswerCount > 0 && (
        <span className="ml-0.5 tabular-nums opacity-80">
          · ★{mentorInfo.bestAnswerCount}
        </span>
      )}
    </span>
  );
}
