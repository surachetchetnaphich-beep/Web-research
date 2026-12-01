export function getRoleLabel(role: string, degreeLevel?: string | null): string {
  switch (role) {
    case "ADMIN":
      return "ผู้ดูแลระบบ (Admin)";
    case "ADVISOR":
      return "อาจารย์ที่ปรึกษาหลัก";
    case "CO_ADVISOR":
      return "อาจารย์ที่ปรึกษาร่วม";
    case "STUDENT":
      return degreeLevel === "DOCTORAL"
        ? "นักศึกษาปริญญาเอก"
        : "นักศึกษาปริญญาโท";
    default:
      return role;
  }
}

export function getRoleBadgeColor(role: string): string {
  switch (role) {
    case "ADMIN":
      return "bg-purple-100 text-purple-800 border-purple-200";
    case "ADVISOR":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "CO_ADVISOR":
      return "bg-teal-100 text-teal-800 border-teal-200";
    case "STUDENT":
      return "bg-slate-100 text-slate-700 border-slate-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}
