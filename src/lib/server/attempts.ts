import "server-only";
import { ApiError } from "./http";

const WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 10;
const fails = new Map<string, { count: number; until: number }>();

/**
 * 같은 접속지에서 같은 아이디로 10분 동안 10번 틀리면 잠시 막는다.
 * 아이디만으로 잠그면 남이 일부러 틀려서 교사를 못 들어오게 할 수 있어 접속지와 묶는다.
 * 서버 인스턴스마다 따로 세는 보조 장치이며, Supabase 의 시도 제한과 함께 동작한다.
 */
export function loginAttempts(req: Request, login: string) {
  const now = Date.now();
  for (const [k, v] of fails) if (v.until < now) fails.delete(k);
  const key = `${req.headers.get("x-real-ip") ?? "local"}|${login.trim().toLowerCase()}`;
  if ((fails.get(key)?.count ?? 0) >= MAX_FAILS) throw new ApiError(429, "비밀번호를 여러 번 틀렸습니다. 10분 뒤에 다시 시도해 주세요.");
  return {
    fail: () => { fails.set(key, { count: (fails.get(key)?.count ?? 0) + 1, until: now + WINDOW_MS }); },
    clear: () => { fails.delete(key); },
  };
}
