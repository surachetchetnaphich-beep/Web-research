"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import type { MilestoneDefinition, ThesisItem } from "@/types/thesis";
import {
  countCompletedMilestones,
  getDegreeMeta,
  getMilestonesForDegree,
} from "@/lib/thesis-utils";

interface ResearchLeadersStripProps {
  theses: ThesisItem[];
  milestoneDefinitions: MilestoneDefinition[];
  doctoralMilestoneDefinitions: MilestoneDefinition[];
  currentUserId: string;
}

export default function ResearchLeadersStrip({
  theses,
  milestoneDefinitions,
  doctoralMilestoneDefinitions,
  currentUserId,
}: ResearchLeadersStripProps) {
  if (theses.length === 0) return null;

  // 1. Advisor/Admin-picked Featured Role Models first
  const featured = theses
    .filter((t) => t.isFeatured)
    .sort((a, b) => b.averageProgress - a.averageProgress);

  const featuredIds = new Set(featured.map((t) => t.id));

  // 2. Auto Top Progress Leaders (sorted by averageProgress DESC, then milestones DESC)
  const autoLeaders = theses
    .filter((t) => !featuredIds.has(t.id) && t.averageProgress > 0)
    .sort((a, b) => {
      if (b.averageProgress !== a.averageProgress) {
        return b.averageProgress - a.averageProgress;
      }
      return (
        countCompletedMilestones(
          b,
          getMilestonesForDegree(
            b.degreeLevel,
            milestoneDefinitions,
            doctoralMilestoneDefinitions
          )
        ) -
        countCompletedMilestones(
          a,
          getMilestonesForDegree(
            a.degreeLevel,
            milestoneDefinitions,
            doctoralMilestoneDefinitions
          )
        )
      );
    });

  // Combine up to 3 standout leaders (or all featured if >3)
  const targetCount = Math.max(3, featured.length);
  const displayLeaders = [
    ...featured.map((t) => ({ thesis: t, kind: "FEATURED" as const })),
    ...autoLeaders
      .slice(0, Math.max(0, targetCount - featured.length))
      .map((t, idx) => ({
        thesis: t,
        kind: "TOP_PROGRESS" as const,
        rank: idx + 1,
      })),
  ];

  if (displayLeaders.length === 0) return null;

  return (
    <section className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/60 via-white to-white p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              ผู้นำความคืบหน้า & แบบอย่างที่แนะนำให้เข้าไปศึกษา
            </h2>
            <p className="text-xs text-slate-500">
              นักศึกษาที่อาจารย์แนะนำเป็นแบบอย่างและผู้ที่มีความคืบหน้าโดดเด่น เพื่อเป็นแนวทางศึกษาไอเดียและระเบียบวิธีวิจัย
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {displayLeaders.map((entry) => {
          const { thesis } = entry;
          const isOwn = thesis.studentId === currentUserId;
          const defs = getMilestonesForDegree(
            thesis.degreeLevel,
            milestoneDefinitions,
            doctoralMilestoneDefinitions
          );
          const doneMs = countCompletedMilestones(thesis, defs);
          const degreeMeta = getDegreeMeta(thesis.degreeLevel);

          return (
            <div
              key={thesis.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md ${
                entry.kind === "FEATURED"
                  ? "border-amber-300 bg-amber-50/40"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  {entry.kind === "FEATURED" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                      <Star className="h-3 w-3 fill-white" />
                      อาจารย์แนะนำให้ศึกษา
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      <Sparkles className="h-3 w-3" />
                      ความคืบหน้าโดดเด่น
                    </span>
                  )}

                  <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-bold text-emerald-700 tabular-nums">
                    {thesis.averageProgress}%
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {thesis.student.name}
                    </p>
                    <span
                      className={`rounded-full border px-1.5 py-0 text-[9px] font-bold shrink-0 ${degreeMeta.badgeClass}`}
                    >
                      {degreeMeta.short}
                    </span>
                    {isOwn && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0 text-[9px] font-semibold text-white shrink-0">
                        คุณ
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-indigo-700">
                    {thesis.researchArea}
                  </p>
                </div>

                <p className="text-xs font-medium text-slate-700 line-clamp-2 leading-snug">
                  {thesis.titleTh}
                </p>

                {entry.kind === "FEATURED" && thesis.featuredNote ? (
                  <p className="rounded-lg bg-white border border-amber-200/80 px-2.5 py-1.5 text-[11px] text-amber-950 leading-relaxed">
                    <strong>จุดเด่นที่แนะนำ:</strong> {thesis.featuredNote}
                  </p>
                ) : (
                  <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Award className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ผ่านเกณฑ์สำเร็จการศึกษาแล้ว {doneMs}/{defs.length} ขั้นตอน
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                <Link
                  href={`/students/${thesis.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                >
                  เข้าไปศึกษาแนวทาง
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
