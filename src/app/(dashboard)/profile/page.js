import { Suspense } from "react";
import { requireUserPage } from "@/lib/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import ChangePasswordForm from "@/components/auth/ChangePasswordForm";

export const metadata = { title: "Profile" };
export const instant = false;

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500" role="status">Loading your profile...</p>}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const user = await requireUserPage();

  return (
    <>
      <PageHeader title="Profile" description="Your account details and security settings." />
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Account</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              <div><dt className="text-slate-500">Name</dt><dd className="font-medium">{user.name}</dd></div>
              <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{user.email}</dd></div>
              <div>
                <dt className="text-slate-500">Member since</dt>
                <dd className="font-medium">
                  {new Date(user.createdAt).toLocaleDateString("en-IN", { dateStyle: "long" })}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
          <CardContent><ChangePasswordForm /></CardContent>
        </Card>
      </div>
    </>
  );
}