"use client";

import { User, UserCheck } from "lucide-react";

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  role?: string;
  degreeLevel?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  iconVariant?: "user" | "check";
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<UserAvatarProps["size"]>,
  { box: string; icon: string }
> = {
  xs: { box: "h-6 w-6", icon: "h-3.5 w-3.5" },
  sm: { box: "h-7 w-7", icon: "h-3.5 w-3.5" },
  md: { box: "h-10 w-10", icon: "h-5 w-5" },
  lg: { box: "h-14 w-14", icon: "h-7 w-7" },
  xl: { box: "h-20 w-20", icon: "h-9 w-9" },
};

function getFallbackColorClass(role?: string, degreeLevel?: string | null) {
  if (role === "STUDENT") {
    return degreeLevel === "DOCTORAL"
      ? "bg-fuchsia-100 text-fuchsia-800"
      : "bg-sky-100 text-sky-800";
  }
  if (role === "ADMIN") {
    return "bg-purple-100 text-purple-800";
  }
  return "bg-indigo-100 text-indigo-800";
}

export default function UserAvatar({
  name,
  avatarUrl,
  role,
  degreeLevel,
  size = "md",
  iconVariant = "user",
  className = "",
}: UserAvatarProps) {
  const dim = SIZE_CLASSES[size];
  const Icon = iconVariant === "check" ? UserCheck : User;

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        className={`${dim.box} rounded-full object-cover shrink-0 border border-slate-200/80 bg-white ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex ${dim.box} items-center justify-center rounded-full shrink-0 ${getFallbackColorClass(
        role,
        degreeLevel
      )} ${className}`}
    >
      <Icon className={dim.icon} />
    </div>
  );
}
