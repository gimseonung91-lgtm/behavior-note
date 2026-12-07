import { ApiError, readJson, route } from "@/lib/server/http";
import { createSupabase } from "@/lib/server/supabase";
import { loginSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const body = await readJson(req, loginSchema);
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signInWithPassword(body);
  if (!error) return;
  if (error.status === 429) throw new ApiError(429, "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  if (error.status === 400) throw new ApiError(401, "이메일 또는 비밀번호가 맞지 않습니다.");
  throw new ApiError(503, "로그인 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
});
