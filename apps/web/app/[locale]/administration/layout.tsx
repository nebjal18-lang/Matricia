import type { ReactNode } from "react";
import { AdminEnvironmentProvider } from "@/modules/admin/ui/admin-environment";
import "@/modules/client/ui/client-experience.css";
import "@/modules/admin/ui/admin-experience.css";
import "@/modules/shared/shell/admin-experience.css";

export default function AdministrationLayout({ children }: { children: ReactNode }) {
  return <AdminEnvironmentProvider production={process.env.APP_ENV === "production"}>{children}</AdminEnvironmentProvider>;
}
