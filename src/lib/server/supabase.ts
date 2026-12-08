import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { flagsOf } from "../accounts";
import { supabaseStatus } from "../env";
import { ApiError } from "./http";

/** 로그인한 교사의 권한으로 동작한다. service role 키를 쓰지 않으므로 항상 RLS 가 적용된다. */
export async function createSupabase() {
  const env = supabaseStatus();
  if (env.problem !== undefined) throw new ApiError(503, `데이터베이스 연결 설정을 확인해 주세요. ${env.problem}`);
  const store = await cookies();
  return createServerClient(env.url, env.key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && env.url.startsWith("https") },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        for (const { name, value, options } of list) store.set(name, value, options);
      },
    },
  });
}

/** 계정 상태는 매번 인증 서버에서 다시 읽으므로, 사용 중지하면 이미 로그인한 화면도 바로 막힌다. */
export async function requireUser({ allowMustChange = false } = {}) {
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ApiError(401, "로그인이 필요합니다.");
  const flags = flagsOf(data.user);
  if (flags.disabled) throw new ApiError(401, "사용이 중지된 계정입니다. 관리자에게 문의해 주세요.");
  if (flags.mustChange && !allowMustChange) throw new ApiError(403, "먼저 비밀번호를 바꿔 주세요.", { code: "password_change_required" });
  return { supabase, user: data.user };
}
export type Supabase = Awaited<ReturnType<typeof createSupabase>>;
