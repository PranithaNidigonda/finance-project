import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/constants";

export default function AuthLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center text-sm text-slate-500" role="status">
          Checking your session...
        </div>
      }
    >
      <AuthContent>{children}</AuthContent>
    </Suspense>
  );
}

async function AuthContent({ children }) {
  if (await getCurrentUser()) redirect("/dashboard"); // already logged in

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white">
            <Sparkles className="h-6 w-6" />
          </div>
          <p className="text-lg font-semibold">{APP_NAME}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">{children}</div>
      </div>
    </main>
  );
}