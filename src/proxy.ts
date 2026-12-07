import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/env";

/** 만료된 로그인 쿠키를 갱신하고, 로그인하지 않은 사용자를 로그인 화면으로 보낸다. API 는 각자 requireUser 로 다시 확인한다. */
export async function proxy(request: NextRequest) {
  const toLogin = () => NextResponse.redirect(new URL("/login", request.url));
  const env = supabaseEnv();
  if (!env) return toLogin();
  const { url, key } = env;

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && url.startsWith("https") },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user ? response : toLogin();
}

export const config = { matcher: ["/students/:path*", "/records/:path*", "/reports/:path*"] };
