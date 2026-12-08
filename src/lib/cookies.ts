type Options = { maxAge?: number; expires?: Date | number };

/** 화면의 코드가 읽지 못하고, 배포 환경에서는 암호화된 연결로만 보내는 로그인 쿠키 */
export const authCookie = (url: string) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && url.startsWith("https") });

/**
 * 공용 컴퓨터에 로그인이 남지 않도록 기한을 빼서, 브라우저를 닫으면 사라지는 쿠키로 만든다.
 * Supabase 라이브러리가 400일로 고정하므로 저장할 때 뺀다. 쿠키를 지우는 요청(maxAge 0)은 그대로 둔다.
 */
export function untilBrowserCloses<T extends Options>(options: T): T {
  if (options.maxAge === 0) return options;
  return { ...options, maxAge: undefined, expires: undefined };
}
