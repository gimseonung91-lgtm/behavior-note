import "server-only";
import { ApiError } from "./http";
import type { Supabase } from "./supabase";

const WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 10;
/** fails 는 틀린 것이 확정된 횟수, running 은 확인 중인 요청, users 는 기다리는 요청까지 합친 수다. */
interface Attempts { fails: number; until: number; running: number; users: number; waiting: (() => void)[] }
const attempts = new Map<string, Attempts>();

/** 틀린 횟수와 확인 중인 요청을 합쳐 10개까지만 들여보내고, 나머지는 앞선 결과가 나올 때까지 기다리게 한다. */
async function enter(a: Attempts) {
  for (;;) {
    if (a.until < Date.now()) a.fails = 0;
    if (a.fails >= MAX_FAILS) throw new ApiError(429, "비밀번호를 여러 번 틀렸습니다. 10분 뒤에 다시 시도해 주세요.");
    if (a.fails + a.running < MAX_FAILS) break;
    await new Promise<void>((resume) => a.waiting.push(resume));
  }
  a.running += 1;
}

/**
 * 비밀번호를 확인한다. 로그인, 비밀번호 변경, 탈퇴가 모두 이 함수를 쓴다. 틀리면 null 을 돌려준다.
 * 같은 접속지에서 같은 아이디로 10분 동안 10번 틀리면 잠시 막는다. 한꺼번에 추측해도 10번을 넘지 못하고,
 * 여러 사람이 맞는 비밀번호로 함께 로그인하면 차례로 모두 들어간다.
 * 아이디만으로 잠그면 남이 일부러 틀려서 교사를 못 들어오게 할 수 있어 접속지와 묶는다.
 * 서버 인스턴스마다 따로 세는 보조 장치이며, Supabase 의 시도 제한과 함께 동작한다.
 */
export async function checkPassword(req: Request, supabase: Supabase, email: string, password: string) {
  for (const [k, v] of attempts) if (!v.users && v.until < Date.now()) attempts.delete(k);
  const key = `${req.headers.get("x-real-ip") ?? "local"}|${email.trim().toLowerCase()}`;
  const a = attempts.get(key) ?? { fails: 0, until: 0, running: 0, users: 0, waiting: [] };
  attempts.set(key, a);
  a.users += 1;
  try {
    await enter(a);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) {
        a.fails = 0;
        return data.user;
      }
      if (error.status === 400) {
        a.fails += 1;
        a.until = Date.now() + WINDOW_MS;
        return null;
      }
      // 계정 서버의 문제는 틀린 횟수로 세지 않는다.
      if (error.status === 429) throw new ApiError(429, "시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.");
      throw new ApiError(503, "로그인 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      a.running -= 1;
      a.waiting.splice(0).forEach((resume) => resume());
    }
  } finally {
    a.users -= 1;
  }
}

const SIGNUP_WINDOW_MS = 60 * 60_000;
const MAX_SIGNUPS = 20;
const signups = new Map<string, number[]>();

/** 계정을 대량으로 만들어 무료 AI 한도를 쓰지 못하게 같은 접속지의 가입 시도를 한 시간에 20번으로 줄인다. 동시에 보내도 넘지 못하게 먼저 센다. */
export function signupLimit(req: Request) {
  const now = Date.now();
  for (const [k, times] of signups) if (times.every((t) => t < now - SIGNUP_WINDOW_MS)) signups.delete(k);
  const key = req.headers.get("x-real-ip") ?? "local";
  const recent = (signups.get(key) ?? []).filter((t) => t >= now - SIGNUP_WINDOW_MS);
  if (recent.length >= MAX_SIGNUPS) throw new ApiError(429, "이 인터넷 주소에서 가입 시도가 많았습니다. 한 시간 뒤에 다시 시도해 주세요.");
  signups.set(key, [...recent, now]);
}
