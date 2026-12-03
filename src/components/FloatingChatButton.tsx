"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

export default function FloatingChatButton({
  unreadCount = 0,
}: {
  unreadCount?: number;
}) {
  const pathname = usePathname();

  // Hide on the chat page itself, login, or printable report pages
  if (
    pathname.startsWith("/chat") ||
    pathname.startsWith("/login") ||
    pathname.endsWith("/report")
  ) {
    return null;
  }

  return (
    <Link
      href="/chat"
      aria-label="เปิดห้องแชตสนทนา"
      className="print:hidden fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 hover:scale-[1.02] active:scale-[0.98] transition-all"
    >
      <span className="relative flex items-center justify-center">
        <MessageCircle className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-2 -right-2 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </span>
      <span>แชตสนทนา</span>
    </Link>
  );
}
