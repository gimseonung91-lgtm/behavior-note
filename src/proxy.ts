import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { flagsOf } from "@/lib/accounts";
import { authCookie, isOldLogin, untilBrowserCloses } from "@/lib/cookies";
import { supabaseEnv } from "@/lib/env";

/** 만료된 로그인 쿠키를 갱신하고, 로그인하지 않은 사용자를 로그인 화면으로 보낸다. API 는 각자 requireUser 로 다시 확인한다. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  /** 다른 화면으로 보낼 때도 새로 받은 로그인 쿠키를 함께 보낸다. 예전 방식의 쿠키는 지운다. */
  const finish = (res: NextResponse) => {
    if (res !== response) for (const c of response.cookies.getAll()) res.cookies.set(c);
    for (const { name } of request.cookies.getAll()) if (isOldLogin(name)) res.cookies.set(name, "", { path: "/", maxAge: 0 });
    return res;
  };
  const go = (path: string) => finish(NextResponse.redirect(new URL(path, request.url)));
  const toLogin = () => go("/login");
  const env = supabaseEnv();
  if (!env) return toLogin();
  const { url, key } = env;

  const supabase = createServerClient(url, key, {
    cookieOptions: authCookie(url),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, untilBrowserCloses(options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user) return toLogin();
  const flags = flagsOf(data.user);
  const path = request.nextUrl.pathname;
  if (flags.disabled) return toLogin();
  if (flags.mustChange && path !== "/account") return go("/account");
  if (path.startsWith("/admin") && !flags.admin) return go("/students");
  return finish(response);
}

export const config = { matcher: ["/students/:path*", "/records/:path*", "/reports/:path*", "/admin/:path*", "/account"] };
