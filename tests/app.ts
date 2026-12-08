/** 브라우저와 Next 서버 대신 요청을 실제 API 함수에 전달한다. 쿠키는 한 사람의 로그인 상태를 뜻한다. */
import { vi } from "vitest";

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
export const ROUTES = Object.entries(import.meta.glob<Record<string, Handler>>("../src/app/api/**/route.ts", { eager: true }))
  .map(([file, handlers]) => ({ path: file.replace("../src/app", "").replace("/route.ts", ""), handlers }));

export let jar = new Map<string, string>();
/** 서버가 값이 있는 쿠키를 저장할 때 쓴 옵션 */
export const cookieOptions: { maxAge?: number; expires?: unknown; httpOnly?: boolean }[] = [];
/** 다른 사람의 브라우저로 바꾼다. 값을 주지 않으면 로그인하지 않은 새 브라우저다. */
export const switchBrowser = (other = new Map<string, string>()) => { jar = other; };

vi.mock("next/headers", () => ({
  cookies: async () => {
    const mine = jar; // 요청을 보낸 브라우저의 쿠키만 바꾼다.
    return {
      getAll: () => [...mine].map(([name, value]) => ({ name, value })),
      set: (name: string, value: string, options?: { maxAge?: number }) => { if (!value || options?.maxAge === 0) mine.delete(name); else { mine.set(name, value); cookieOptions.push(options ?? {}); } },
    };
  },
}));

const realFetch = globalThis.fetch;
export async function appFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof input !== "string" || !input.startsWith("/api")) return realFetch(input, init);
  const url = new URL(input, "http://localhost");
  const id = /^(\/api\/(?:admin\/users|records|students))\/([^/]+)$/.exec(url.pathname);
  const found = ROUTES.find((r) => r.path === (id ? `${id[1]}/[id]` : url.pathname));
  const handler = found?.handlers[init?.method ?? "GET"];
  if (!handler) throw new Error(`없는 API: ${init?.method ?? "GET"} ${input}`);
  return handler(new Request(url, init), { params: Promise.resolve({ id: id?.[2] ?? "" }) });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; data: any }> {
  const res = await appFetch(path, { method, headers, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
  return { status: res.status, data: await res.json() };
}

let made = 0;
export const PASSWORD = "local-password-1"; // 대역 서버 전용 값
export const newLogin = () => `t${[...`${Date.now()}${made++}`].map((d) => "abcdefghij"[Number(d)]).join("")}`.slice(0, 20);
/** 테스트마다 새 회원을 만들어 서로의 자료에 기대지 않게 한다. */
export async function signUp(login = newLogin()) {
  switchBrowser();
  const res = await call("POST", "/api/auth/signup", { login, password: PASSWORD, privacy: true, adult: true }, { "x-real-ip": login });
  if (res.status !== 200) throw new Error(`가입 실패 ${res.status}`);
  return login;
}
export const signIn = (login: string, password = "local-only") => { switchBrowser(); return call("POST", "/api/auth/login", { login, password }); };
