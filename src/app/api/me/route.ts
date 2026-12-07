import { flagsOf, toLoginId } from "@/lib/accounts";
import { route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";

export const GET = route(async () => {
  const { user } = await requireUser({ allowMustChange: true });
  const { admin, shared, mustChange } = flagsOf(user);
  return { login: toLoginId(user.email), admin, shared, mustChange };
});
