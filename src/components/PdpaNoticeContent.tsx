import { ShieldCheck } from "lucide-react";
import { buildPdpaSections, PDPA_POLICY_VERSION } from "@/lib/pdpa";
import type { SiteBranding } from "@/types/thesis";

interface PdpaNoticeContentProps {
  branding: SiteBranding;
  compact?: boolean;
}

export default function PdpaNoticeContent({
  branding,
  compact = false,
}: PdpaNoticeContentProps) {
  const sections = buildPdpaSections(branding);

  return (
    <div className={compact ? "space-y-4" : "space-y-5"}>
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 sm:p-4 text-xs sm:text-sm text-indigo-950 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-indigo-800">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            ประกาศความเป็นส่วนตัว (PDPA Privacy Notice)
          </span>
          <span className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
            เวอร์ชัน {PDPA_POLICY_VERSION}
          </span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          สำหรับผู้ใช้งานระบบ{" "}
          <strong className="text-slate-800">{branding.siteName}</strong> —{" "}
          เพื่อให้เป็นไปตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)
          กรุณาอ่านรายละเอียดการเก็บรวบรวม ใช้ และคุ้มครองข้อมูลส่วนบุคคลก่อนเข้าสู่ระบบ
        </p>
      </div>

      <div className="space-y-3.5">
        {sections.map((sec) => (
          <section
            key={sec.number}
            className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 space-y-2"
          >
            <h3 className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-extrabold text-indigo-700">
                {sec.number}
              </span>
              <span>{sec.title}</span>
            </h3>
            <ul className="space-y-1.5 pl-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
              {sec.items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
