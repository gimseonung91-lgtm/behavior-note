import { flagsOf, toEmail } from "@/lib/accounts";
import { loginAttempts } from "@/lib/server/attempts";
import { ApiError, readJson, route } from "@/lib/server/http";
import { createSupabase } from "@/lib/server/supabase";
import { loginSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const body = await readJson(req, loginSchema);
  const attempts = loginAttempts(req, toEmail(body.login));
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: toEmail(body.login), password: body.password });
  if (data.user && flagsOf(data.user).disabled) {
    await supabase.auth.signOut({ scope: "local" });
    throw new ApiError(401, "아이디 또는 비밀번호가 맞지 않거나 사용이 중지된 계정입니다.");
  }
  if (!error) {
    attempts.clear();
    return { mustChange: flagsOf(data.user).mustChange };
  }
  if (error.status === 429) throw new ApiError(429, "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  attempts.fail();
  if (error.status === 400) throw new ApiError(401, "아이디 또는 비밀번호가 맞지 않거나 사용이 중지된 계정입니다.");
  throw new ApiError(503, "로그인 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
});
