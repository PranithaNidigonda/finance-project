import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import SystemStatus from "@/components/SystemStatus";

export const metadata = { title: "Dashboard" };
export const instant = false;

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500" role="status">Loading your dashboard...</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const user = await requireUserPage();
  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Your financial widgets arrive in Phase 5."
      />
      <SystemStatus />
    </>
  );
}