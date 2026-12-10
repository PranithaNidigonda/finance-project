import { apiHandler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { publicUser } from "@/modules/auth/service";

export const GET = apiHandler(async () => {
  const { user } = await requireUser();
  return json({ user: publicUser(user) });
});