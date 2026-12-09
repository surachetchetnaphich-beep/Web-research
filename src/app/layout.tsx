import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import { getSiteSettings } from "@/lib/settings";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-noto-sans-thai",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `${settings.siteName} — ${settings.siteSubtitle}`,
    description: settings.siteSubtitle,
  };
}

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('thesistrack-theme');if(t==='dark'){document.documentElement.classList.add('dark');}var c=localStorage.getItem('thesistrack-cursor');document.documentElement.dataset.cursor=(c==='pen'||c==='default'||c==='pencil')?c:'pencil';}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      className={`${notoSansThai.variable} ${inter.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans min-h-screen bg-slate-50 text-slate-800 transition-colors duration-200">
        {children}
      </body>
    </html>
  );
}
