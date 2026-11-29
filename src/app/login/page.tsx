import { getSiteSettings } from "@/lib/settings";
import LoginClient from "@/components/LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const branding = await getSiteSettings();
  return <LoginClient branding={branding} />;
}
