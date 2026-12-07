import { signupSchema, toEmail } from "@/lib/accounts";
import { createMember } from "@/lib/server/admin";
import { signupLimit } from "@/lib/server/attempts";
import { ApiError, guardPrivacy, readJson, route } from "@/lib/server/http";
import { createSupabase } from "@/lib/server/supabase";

/** 가입은 이 API 로만 받는다. Supabase 의 공개 가입은 꺼 두어 아이디 규칙과 동의를 건너뛸 수 없게 한다. */
export const POST = route(async (req) => {
  const { login, password } = await readJson(req, signupSchema);
  guardPrivacy(false, login);
  signupLimit(req);
  await createMember(login, password);
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email: toEmail(login), password });
  if (error) throw new ApiError(503, "가입은 됐지만 자동 로그인을 하지 못했습니다. 로그인 화면에서 다시 로그인해 주세요.");
});
