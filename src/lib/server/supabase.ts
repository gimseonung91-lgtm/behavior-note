import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ApiError } from "./http";

export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

/** 로그인한 교사의 권한으로 동작한다. service role 키를 쓰지 않으므로 항상 RLS 가 적용된다. */
export async function createSupabase() {
  const env = supabaseEnv();
  if (!env) throw new ApiError(503, "데이터베이스가 아직 설정되지 않았습니다. 관리자에게 문의해 주세요.");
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

export async function requireUser() {
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ApiError(401, "로그인이 필요합니다.");
  return { supabase, user: data.user };
}
export type Supabase = Awaited<ReturnType<typeof createSupabase>>;
