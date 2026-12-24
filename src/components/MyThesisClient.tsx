"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  FolderGit2,
  Globe,
  Lock,
  Presentation,
  Printer,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { MilestoneDefinition, ThesisItem } from "@/types/thesis";
import { formatThaiDateTime } from "@/lib/thesis-utils";
import { buildAiChatPromptUrl } from "@/lib/ai-agent-shared";
import { OverallProgressBadge } from "@/components/ProgressBars";
import ChapterNotesProgress from "@/components/ChapterNotesProgress";
import MeetingAppointmentBox from "@/components/MeetingBadge";
import MilestoneChecklist from "@/components/MilestoneChecklist";

export default function MyThesisClient({
  initialThesis,
  allowPeerLinkSharing = true,
  milestoneDefinitions,
}: {
  initialThesis: ThesisItem;
  allowPeerLinkSharing?: boolean;
  milestoneDefinitions?: MilestoneDefinition[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initialThesis.student.name);
  const [titleTh, setTitleTh] = useState(initialThesis.titleTh);
  const [titleEn, setTitleEn] = useState(initialThesis.titleEn || "");
  const [researchArea, setResearchArea] = useState(initialThesis.researchArea);
  const [ideaSummary, setIdeaSummary] = useState(initialThesis.ideaSummary);
  const [methodology, setMethodology] = useState(initialThesis.methodology);
  const [studentNotes, setStudentNotes] = useState(initialThesis.studentNotes);
  const [manuscriptUrl, setManuscriptUrl] = useState(
    initialThesis.manuscriptUrl || ""
  );
  const [slidesUrl, setSlidesUrl] = useState(initialThesis.slidesUrl || "");
  const [repositoryUrl, setRepositoryUrl] = useState(
    initialThesis.repositoryUrl || ""
  );
  const [shareLinksWithPeers, setShareLinksWithPeers] = useState(
    initialThesis.shareLinksWithPeers
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/theses/${initialThesis.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          titleTh,
          titleEn,
          researchArea,
          ideaSummary,
          methodology,
          studentNotes,
          manuscriptUrl,
          slidesUrl,
          repositoryUrl,
          shareLinksWithPeers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถบันทึกข้อมูลได้");
        return;
      }
      setMessage("บันทึกข้อมูลโปรไฟล์ ลิงก์เอกสาร และบันทึกส่วนตัวเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            กลับไปหน้าภาพรวมกลุ่มวิจัย
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            โปรไฟล์ ลิงก์เอกสาร และบันทึกวิทยานิพนธ์ของฉัน
          </h1>
          <p className="text-sm text-slate-500">
            อัปเดตไอเดีย ระเบียบวิธีวิจัย แนบลิงก์ร่างเล่มล่าสุด และบันทึกความคืบหน้าส่วนตัวให้อาจารย์และเพื่อนในกลุ่มเห็น
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={buildAiChatPromptUrl(
              "ช่วยวิเคราะห์หัวข้อวิทยานิพนธ์และบทที่ฉันยังได้ % น้อย เทียบกับเอกสารที่มีอยู่ในห้องสมุดวิจัยส่วนตัวและส่วนกลาง แล้วแนะนำว่าควรหยิบ Paper ไหนมาใช้อ้างอิงในบทที่ 2 หรือบทที่ 3 ต่อดี"
            )}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI แนะนำ Paper จากห้องสมุด
          </Link>
          <Link
            href={`/students/${initialThesis.id}/report`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            พิมพ์ / บันทึก PDF สรุปก่อนเข้าพบอาจารย์
          </Link>
          <Link
            href={`/students/${initialThesis.id}`}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
          >
            ดูหน้ารายละเอียด & ตอบกลับข้อเสนอแนะ
          </Link>
        </div>
      </div>

      {/* Read-only Progress, Milestones & Next Meeting Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              <Lock className="h-3 w-3" />
              อ่านอย่างเดียว (อัปเดตโดยอาจารย์ที่ปรึกษาหลัก)
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-900">
              สถานะความคืบหน้าและเกณฑ์จบปัจจุบันของคุณ
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-500">
              <CalendarClock className="h-3.5 w-3.5" />
              อัปเดตล่าสุด: {formatThaiDateTime(initialThesis.lastAdvisorUpdate)}
            </span>
            <OverallProgressBadge value={initialThesis.averageProgress} />
          </div>
        </div>

        <ChapterNotesProgress
          thesisId={initialThesis.id}
          progress={initialThesis}
          initialChapterNotes={initialThesis.chapterNotes}
          initialChapterLinks={initialThesis.chapterLinks}
          editable
          canEditLinks
        />

        <div className="pt-2 border-t border-slate-100">
          <MilestoneChecklist
            milestones={initialThesis}
            definitions={milestoneDefinitions}
          />
        </div>

        <div className="space-y-3">
          <MeetingAppointmentBox
            studentName={initialThesis.student.name}
            titleTh={initialThesis.titleTh}
            nextAction={initialThesis.nextAction}
            nextMeetingAt={initialThesis.nextMeetingAt}
            nextMeetingType={initialThesis.nextMeetingType}
            nextMeetingLocation={initialThesis.nextMeetingLocation}
          />

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 mb-1">
              <ClipboardList className="h-3.5 w-3.5" />
              สิ่งที่อาจารย์มอบหมายให้เตรียมในครั้งต่อไป
            </div>
            <p className="text-sm text-amber-950">
              {initialThesis.nextAction || "ยังไม่มีรายการที่ระบุไว้"}
            </p>
          </div>
        </div>
      </section>

      {/* Editable Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            แก้ไขข้อมูลโปรไฟล์ ลิงก์ร่างเอกสาร แนวคิดวิจัย และบันทึกส่วนตัว
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ลิงก์ร่างเอกสารจะช่วยให้อาจารย์และอาจารย์ที่ปรึกษาร่วมคลิกเปิดตรวจงานก่อนเข้า Meeting ได้ทันที
          </p>
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Draft / Work Links */}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3.5">
          <h3 className="text-sm font-bold text-indigo-950">
            ลิงก์ร่างงานและเอกสารวิทยานิพนธ์ (URL)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <FileText className="h-3.5 w-3.5 text-indigo-600" />
                ร่างเล่มวิทยานิพนธ์ (Docs / Overleaf)
              </label>
              <input
                type="text"
                value={manuscriptUrl}
                onChange={(e) => setManuscriptUrl(e.target.value)}
                placeholder="https://docs.google.com/..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Presentation className="h-3.5 w-3.5 text-sky-600" />
                สไลด์นำเสนอ (Slides / Canva)
              </label>
              <input
                type="text"
                value={slidesUrl}
                onChange={(e) => setSlidesUrl(e.target.value)}
                placeholder="https://docs.google.com/presentation/..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <FolderGit2 className="h-3.5 w-3.5 text-slate-600" />
                โค้ด / ข้อมูลวิจัย (GitHub / Drive)
              </label>
              <input
                type="text"
                value={repositoryUrl}
                onChange={(e) => setRepositoryUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Peer Privacy Control */}
          <div className="pt-2 border-t border-indigo-200/60">
            {!allowPeerLinkSharing ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                <span>
                  <strong>นโยบายความเป็นส่วนตัวของกลุ่มวิจัย:</strong>{" "}
                  ผู้ดูแลระบบปิดการแชร์ลิงก์เอกสารระหว่างนักศึกษาทั้งกลุ่ม
                  ลิงก์ที่คุณแนบไว้จะมองเห็นได้เฉพาะตัวคุณและอาจารย์เท่านั้น
                </span>
              </div>
            ) : (
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 cursor-pointer hover:border-indigo-300 transition-colors">
                <input
                  type="checkbox"
                  checked={shareLinksWithPeers}
                  onChange={(e) => setShareLinksWithPeers(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-semibold text-slate-800">
                      อนุญาตให้เพื่อนนักศึกษาในกลุ่มเห็นลิงก์เอกสารเหล่านี้
                    </span>
                    {shareLinksWithPeers ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                        <Globe className="h-3 w-3" />
                        เปิดแชร์ให้เพื่อน
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        <Lock className="h-3 w-3" />
                        ส่วนตัว (เฉพาะคุณและอาจารย์)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    หากไม่ติ๊กเลือก (แนะนำเพื่อป้องกันการคัดลอกผลงาน) ลิงก์ร่างเล่ม สไลด์ และโค้ดจะถูกซ่อนจากเพื่อนนักศึกษาคนอื่นอย่างสมบูรณ์ โดยอาจารย์และตัวคุณยังเปิดดูได้ตามปกติ
                  </p>
                </div>
              </label>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อ-นามสกุล
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              สาขา / แขนงงานวิจัย
            </label>
            <input
              type="text"
              required
              value={researchArea}
              onChange={(e) => setResearchArea(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            ชื่อหัวข้อวิทยานิพนธ์ (ภาษาไทย)
          </label>
          <input
            type="text"
            required
            value={titleTh}
            onChange={(e) => setTitleTh(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            ชื่อหัวข้อวิทยานิพนธ์ (ภาษาอังกฤษ — ถ้ามี)
          </label>
          <input
            type="text"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            สรุปไอเดียวิจัย (Research Idea)
          </label>
          <textarea
            rows={3}
            required
            value={ideaSummary}
            onChange={(e) => setIdeaSummary(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            ระเบียบวิธีวิจัย (Methodology)
          </label>
          <textarea
            rows={3}
            required
            value={methodology}
            onChange={(e) => setMethodology(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            บันทึกส่วนตัว / รายงานความคืบหน้าล่าสุดของตนเอง (Student Notes)
          </label>
          <textarea
            rows={4}
            value={studentNotes}
            onChange={(e) => setStudentNotes(e.target.value)}
            placeholder="บันทึกผลการทดลอง ปัญหาที่พบ หรือคำถามที่อยากปรึกษาอาจารย์ในรอบถัดไป..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            <Save className="h-4 w-4" />
            {saving ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}
          </button>
        </div>
      </form>
    </div>
  );
}
