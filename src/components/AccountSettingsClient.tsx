"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Save,
  Trash2,
  Upload,
  UserCog,
} from "lucide-react";
import type { AuthUser } from "@/types/thesis";
import { getRoleBadgeColor, getRoleLabel } from "@/lib/auth-client";
import {
  compressImageFileToAvatar,
  estimateDataUrlKb,
} from "@/lib/avatar-utils";
import UserAvatar from "@/components/UserAvatar";

export default function AccountSettingsClient({ user }: { user: AuthUser }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [department, setDepartment] = useState(user.department || "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user.avatarUrl ?? null
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  async function saveAvatarToServer(nextAvatarUrl: string | null) {
    setUploadingAvatar(true);
    setAvatarError("");
    setAvatarMessage("");
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: nextAvatarUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAvatarError(data.error || "ไม่สามารถบันทึกรูปโปรไฟล์ได้");
        return;
      }
      setAvatarUrl(data.user?.avatarUrl ?? null);
      setAvatarMessage(
        nextAvatarUrl
          ? `อัปโหลดรูปโปรไฟล์เรียบร้อยแล้ว (${estimateDataUrlKb(
              nextAvatarUrl
            )} KB) — แสดงผลในแชตและแถบเมนูทันที`
          : "ลบรูปโปรไฟล์เรียบร้อยแล้ว"
      );
      router.refresh();
    } catch {
      setAvatarError("เกิดข้อผิดพลาดในการอัปโหลดรูปโปรไฟล์");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleAvatarFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input so selecting the same file again still triggers onChange
    e.target.value = "";
    if (!file) return;

    setAvatarError("");
    setAvatarMessage("");
    setUploadingAvatar(true);
    try {
      const compressed = await compressImageFileToAvatar(file);
      await saveAvatarToServer(compressed);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "ไม่สามารถประมวลผลรูปภาพนี้ได้"
      );
      setUploadingAvatar(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword && newPassword !== confirmPassword) {
      setError("รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          department,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถบันทึกข้อมูลบัญชีได้");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("บันทึกการตั้งค่าบัญชีและรหัสผ่านเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้าภาพรวมกลุ่มวิจัย
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">
            ตั้งค่าบัญชีและรหัสผ่านของฉัน
          </h1>
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${getRoleBadgeColor(
              user.role
            )}`}
          >
            {getRoleLabel(user.role)}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          แก้ไขชื่อ-นามสกุล อีเมลเข้าสู่ระบบ และเปลี่ยนรหัสผ่านเพื่อความปลอดภัยของบัญชีคุณ
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-6"
      >
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {success}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
            <Camera className="h-4 w-4 text-indigo-600" />
            รูปโปรไฟล์ (แสดงในห้องแชตและแถบเมนู)
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="relative shrink-0 self-start sm:self-auto">
              <UserAvatar
                name={name || user.name}
                avatarUrl={avatarUrl}
                role={user.role}
                degreeLevel={user.degreeLevel}
                size="xl"
                className="ring-2 ring-white shadow-sm"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                title="เปลี่ยนรูปโปรไฟล์"
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-white shadow hover:bg-indigo-700 disabled:opacity-50 transition-colors ring-2 ring-white"
              >
                {uploadingAvatar ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  อัปโหลดรูปโปรไฟล์ของคุณ
                </p>
                <p className="text-xs text-slate-500">
                  รองรับไฟล์ JPG, PNG หรือ WebP — ระบบจะครอปจัตุรัสและย่อขนาดอัตโนมัติ (160×160 px) เพื่อโหลดไวและไม่เปลืองพื้นที่ระบบ
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  {uploadingAvatar
                    ? "กำลังอัปโหลด..."
                    : avatarUrl
                    ? "เปลี่ยนรูปโปรไฟล์"
                    : "เลือกรูปโปรไฟล์"}
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => saveAvatarToServer(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    ลบรูปโปรไฟล์
                  </button>
                )}
              </div>

              {avatarMessage && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {avatarMessage}
                </p>
              )}
              {avatarError && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {avatarError}
                </p>
              )}
            </div>
          </div>

          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 pt-2">
            <UserCog className="h-4 w-4 text-indigo-600" />
            ข้อมูลส่วนตัว
          </h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อ-นามสกุล
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                อีเมลเข้าสู่ระบบ
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ภาควิชา / หน่วยงาน
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2 border-t border-slate-100">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-amber-600" />
            เปลี่ยนรหัสผ่าน (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)
          </h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              รหัสผ่านปัจจุบัน
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="กรอกรหัสผ่านเดิมเพื่อยืนยัน"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
              </label>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="ตั้งรหัสผ่านใหม่"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ยืนยันรหัสผ่านใหม่
              </label>
              <input
                type="password"
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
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
