import { flagsOf, toEmail } from "@/lib/accounts";
import { checkPassword } from "@/lib/server/attempts";
import { ApiError, readJson, route } from "@/lib/server/http";
import { createSupabase } from "@/lib/server/supabase";
import { loginSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const body = await readJson(req, loginSchema);
  const supabase = await createSupabase();
  const user = await checkPassword(req, supabase, toEmail(body.login), body.password);
  const flags = user && flagsOf(user);
  if (flags?.disabled) await supabase.auth.signOut({ scope: "local" });
  if (!flags || flags.disabled) throw new ApiError(401, "아이디 또는 비밀번호가 맞지 않거나 사용이 중지된 계정입니다.");
  return { mustChange: flags.mustChange };
});
