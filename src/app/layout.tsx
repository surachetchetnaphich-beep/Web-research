import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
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

export const metadata: Metadata = {
  title: "ThesisTrack — ระบบติดตามความคืบหน้าวิทยานิพนธ์ปริญญาโท",
  description:
    "แพลตฟอร์มติดตามความคืบหน้าวิทยานิพนธ์ แลกเปลี่ยนแนวคิดและระเบียบวิธีวิจัย สำหรับกลุ่มวิจัยระดับบัณฑิตศึกษา",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${notoSansThai.variable} ${inter.variable}`}>
      <body className="font-sans min-h-screen bg-slate-50 text-slate-800">
        {children}
      </body>
    </html>
  );
}
