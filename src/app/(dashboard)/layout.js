import { Suspense } from "react";
import AppShell from "@/components/layout/AppShell";
import { requireUserPage } from "@/lib/auth";

export default function DashboardLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center text-sm text-slate-500" role="status">
          Loading your dashboard...
        </div>
      }
    >
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}

async function AuthenticatedDashboard({ children }) {
  const user = await requireUserPage();
  return <AppShell user={{ name: user.name, email: user.email }}>{children}</AppShell>;
}