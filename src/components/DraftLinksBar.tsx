"use client";

import {
  ExternalLink,
  FileText,
  FolderGit2,
  Globe,
  Lock,
  Presentation,
} from "lucide-react";

interface DraftLinksBarProps {
  manuscriptUrl?: string | null;
  slidesUrl?: string | null;
  repositoryUrl?: string | null;
  compact?: boolean;
  hiddenByPrivacy?: boolean;
  showPrivacyBadge?: boolean;
  isSharedWithPeers?: boolean;
}

export default function DraftLinksBar({
  manuscriptUrl,
  slidesUrl,
  repositoryUrl,
  compact = false,
  hiddenByPrivacy = false,
  showPrivacyBadge = false,
  isSharedWithPeers = false,
}: DraftLinksBarProps) {
  if (hiddenByPrivacy) {
    if (compact) return null;
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-600">
        <Lock className="h-4 w-4 text-slate-500 shrink-0" />
        <span>
          ลิงก์เอกสารและไฟล์แนบถูกตั้งค่าเป็นส่วนตัว (มองเห็นได้เฉพาะเจ้าของผลงานและอาจารย์ เพื่อป้องกันการคัดลอกผลงาน)
        </span>
      </div>
    );
  }

  const links = [
    {
      url: manuscriptUrl,
      label: "ร่างเล่มวิทยานิพนธ์",
      short: "ร่างเล่ม",
      icon: FileText,
      style: "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100",
    },
    {
      url: slidesUrl,
      label: "สไลด์นำเสนอ",
      short: "สไลด์",
      icon: Presentation,
      style: "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100",
    },
    {
      url: repositoryUrl,
      label: "โค้ด / ข้อมูลวิจัย",
      short: "โค้ด/ข้อมูล",
      icon: FolderGit2,
      style: "border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200",
    },
  ].filter((item) => Boolean(item.url));

  if (links.length === 0) {
    if (compact) return null;
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3.5 text-xs text-slate-500">
        นักศึกษายังไม่ได้แนบลิงก์ร่างเล่มวิทยานิพนธ์ สไลด์ หรือโค้ด/ข้อมูลวิจัย
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.short}
              href={item.url!}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors ${
                compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-2 text-xs sm:text-sm"
              } ${item.style}`}
            >
              <Icon className={compact ? "h-3 w-3" : "h-4 w-4"} />
              {compact ? item.short : item.label}
              <ExternalLink className={compact ? "h-2.5 w-2.5" : "h-3.5 w-3.5"} />
            </a>
          );
        })}
      </div>

      {showPrivacyBadge && !compact && (
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          {isSharedWithPeers ? (
            <>
              <Globe className="h-3.5 w-3.5 text-teal-600" />
              <span>
                สถานะความเป็นส่วนตัว: เปิดแชร์ให้เพื่อนนักศึกษาในกลุ่มเห็นลิงก์เหล่านี้ได้
              </span>
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              <span>
                สถานะความเป็นส่วนตัว: ส่วนตัว (เห็นเฉพาะเจ้าของผลงานและอาจารย์ — ปิดกั้นจากเพื่อนนักศึกษา)
              </span>
            </>
          )}
        </p>
      )}
    </div>
  );
}
