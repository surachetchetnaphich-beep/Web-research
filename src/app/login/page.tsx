"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

const DEMO_ACCOUNTS = [
  {
    role: "อาจารย์ที่ปรึกษาหลัก (Admin)",
    name: "รศ.ดร.สมชาย วิทยาการ",
    email: "advisor@university.ac.th",
    password: "password123",
    desc: "จัดการนักศึกษา ปรับ % บทที่ 1-5 บันทึกการให้คำปรึกษา และจัดการผู้ใช้",
    badge: "bg-indigo-100 text-indigo-800",
    icon: ShieldCheck,
  },
  {
    role: "อาจารย์ที่ปรึกษาร่วม (Co-Advisor)",
    name: "ผศ.ดร.วิภาดา นวัตกรรม",
    email: "coadvisor1@university.ac.th",
    password: "password123",
    desc: "ดูภาพรวมทั้งหมดหรือเฉพาะนักศึกษาที่ดูแล และเพิ่มข้อเสนอแนะ",
    badge: "bg-teal-100 text-teal-800",
    icon: UserCheck,
  },
  {
    role: "นักศึกษาปริญญาโท (Student)",
    name: "นายณัฐพงศ์ เจริญสุข",
    email: "nattapong@student.ac.th",
    password: "password123",
    desc: "ดูไอเดียและวิธีวิจัยของเพื่อนทุกคน แก้ไขได้เฉพาะโปรไฟล์/บันทึกของตนเอง",
    badge: "bg-slate-200 text-slate-800",
    icon: BookOpen,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitLogin(email, password);
  }

  function handleDemoLogin(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    submitLogin(demoEmail, demoPassword);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Login Form */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">ThesisTrack</h1>
                <p className="text-xs text-slate-500">
                  ระบบติดตามความคืบหน้าวิทยานิพนธ์ระดับปริญญาโท
                </p>
              </div>
            </div>

            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">เข้าสู่ระบบ</h2>
              <p className="mt-1 text-sm text-slate-500">
                เข้าสู่ระบบเพื่อดูความคืบหน้ากลุ่มวิจัย แลกเปลี่ยนไอเดีย หรืออัปเดตผลการให้คำปรึกษา
              </p>
            </div>

            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  อีเมลสถาบัน (Email)
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.ac.th"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  รหัสผ่าน (Password)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านของคุณ"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 transition-colors"
              >
                {loading ? "กำลังตรวจสอบสิทธิ์..." : "เข้าสู่ระบบ"}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-400 flex items-center justify-between">
            <span>ปลอดภัยด้วย JWT HTTP-Only Session + Bcrypt</span>
            <span>3 ระดับสิทธิ์การใช้งาน</span>
          </div>
        </div>

        {/* Right: Demo Quick Login Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-indigo-100 bg-slate-900 p-6 sm:p-8 text-white shadow-sm flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 border border-indigo-400/30 px-3 py-1 text-xs font-medium text-indigo-200 mb-4">
              <Users className="h-3.5 w-3.5" />
              ข้อมูลทดสอบพร้อมใช้งาน (นักศึกษา 10 คน)
            </div>
            <h3 className="text-xl font-bold tracking-tight">
              ทดลองเข้าสู่ระบบตามบทบาท
            </h3>
            <p className="mt-1.5 text-sm text-slate-300">
              คลิกเลือกบทบาทด้านล่างเพื่อเข้าทดสอบสิทธิ์การใช้งานทั้ง 3 ระดับได้ทันที (รหัสผ่านทุกบัญชีคือ{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-indigo-200">
                password123
              </code>
              )
            </p>

            <div className="mt-5 space-y-3">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(acc.email, acc.password)}
                    className="w-full text-left rounded-xl border border-white/10 bg-white/5 p-3.5 hover:bg-white/10 hover:border-indigo-400/50 transition-all group disabled:opacity-60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {acc.name}
                          </p>
                          <p className="text-xs text-indigo-200/80">{acc.email}</p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${acc.badge}`}
                      >
                        {acc.role.split(" ")[0]}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                      {acc.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs text-slate-300">
            <p className="font-medium text-indigo-200 mb-1">
              บัญชีนักศึกษาและ Co-Advisor อื่นๆ ในระบบ:
            </p>
            <p className="leading-relaxed">
              Co-Advisor 2: <code className="text-white">coadvisor2@university.ac.th</code>
              <br />
              นักศึกษา 10 คน: <code className="text-white">nattapong</code>,{" "}
              <code className="text-white">pimchanok</code>,{" "}
              <code className="text-white">kittiphat</code>,{" "}
              <code className="text-white">siriporn</code>,{" "}
              <code className="text-white">thanawat</code> ฯลฯ{" "}
              <code className="text-indigo-200">@student.ac.th</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
