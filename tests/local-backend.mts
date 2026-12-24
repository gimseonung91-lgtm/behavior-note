/**
 * 계정·키 없이 화면을 점검하기 위한 로컬 대역 서버 (npm run backend:local).
 * - DB: 실제 마이그레이션을 메모리 속 PGlite(Postgres)에 실행하므로 제약조건과 RLS 는 진짜로 동작한다.
 * - Supabase Auth/REST: 앱이 쓰는 부분만 흉내 낸다.
 * - Gemini: 정해진 가짜 답을 준다. AI 품질은 검증하지 않는다. 서술에 "AI장애"가 있으면 503 을 준다.
 */
import { createServer, type IncomingMessage } from "node:http";
import { createDb } from "./db-setup.mts";

const PORT = Number(process.env.LOCAL_BACKEND_PORT ?? 54399);
const SECRET = "local-secret"; // 로컬 대역 전용 값. 실제 키가 아니다.
interface LocalUser { id: string; email: string; password: string; app_metadata?: Record<string, unknown>; banned?: boolean; created_at?: string; last_sign_in_at?: string }
const USERS: LocalUser[] = [
  { id: "00000000-0000-4000-8000-00000000000a", email: "teacher@example.com", password: "local-only" },
  { id: "00000000-0000-4000-8000-00000000000b", email: "other@example.com", password: "local-only" },
  { id: "00000000-0000-4000-8000-00000000000c", email: "admin@example.com", password: "local-only", app_metadata: { role: "admin" } },
];
const STARTED = new Date().toISOString();
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const expires = () => Math.floor(Date.now() / 1000) + 3600;
const tokenFor = (id: string) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", aud: "authenticated", exp: expires() })}.bG9jYWw`;
const userOf = (req: IncomingMessage) => {
  try {
    const { sub } = JSON.parse(Buffer.from(req.headers.authorization!.split(".")[1], "base64url").toString());
    return USERS.find((u) => u.id === sub);
  } catch {
    return undefined;
  }
};
const publicUser = (u: (typeof USERS)[number]) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: u.app_metadata ?? {}, user_metadata: {}, last_sign_in_at: u.last_sign_in_at, created_at: u.created_at ?? STARTED });
const ident = (s: string) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error("bad identifier");
  return `"${s}"`;
};
const OPS: Record<string, string> = { eq: "=", gte: ">=", lt: "<" };
const RESERVED = new Set(["select", "order", "limit", "columns", "on_conflict", "offset"]);

const DRAFT = { setting_event: "", antecedent: "교사가 받아쓰기 시작을 안내함", behavior: "공책을 덮고 책상 밑으로 들어감", consequence: "받아쓰기가 끝나자 스스로 나옴", place: "교실", frequency: 1, duration_min: 5, intensity: 1, function: "escape", confidence: "high", rationale: "(로컬 가짜 응답) 과제 안내 뒤에 나타나고 과제가 끝나자 멈춰 회피 기능일 가능성이 있습니다.", replacement_behaviors: [{ behavior: "'도와주세요' 카드 건네기", how: "카드를 건네면 바로 도와줍니다." }], strategy_ids: ["fct", "choice", "없는전략"], strategy_guidance: [{ strategy_id: "fct", recommendation: "받아쓰기 전에 쉬고 싶다는 카드를 눈에 보이는 곳에 둡니다. 행동이 시작되기 전에 짧게 사용 방법을 알려 주고, 카드를 건네면 약속한 도움을 바로 제공합니다." }, { strategy_id: "choice", recommendation: "받아쓰기 시작 전에 먼저 할 문항이나 필기도구를 두 가지 중 고르게 합니다. 선택한 항목으로 짧은 과제부터 시작하고, 선택이 실제로 존중되도록 준비합니다." }, { strategy_id: "ncr", recommendation: "받아쓰기 시작 전과 진행 중 일정한 간격으로 짧게 교사와 확인하는 시간을 먼저 제공합니다. 학생이 예측할 수 있도록 시각 신호를 함께 쓰고, 관심 제공 간격은 관찰에 따라 조정합니다." }], needs_check: ["받아쓰기의 난이도는 어땠나요?"] };
const NARRATIVE = { summary: "(로컬 가짜 응답) 이달의 요약입니다.", interpretation: "기능은 가설입니다.", strategy_ids: ["fct", "없는전략"] };

const db = await createDb();
for (const u of USERS) await db.query("insert into auth.users (id, email) values ($1, $2)", [u.id, u.email]);

export const server = createServer(async (req, res) => {
  const url = new URL(req.url!, `http://localhost:${PORT}`);
  const q = url.searchParams;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString();
  const body = raw ? JSON.parse(raw) : null;
  const send = (status: number, data?: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(data === undefined ? "" : JSON.stringify(data));
  };

  if (url.pathname.includes(":generateContent")) {
    if (raw.includes("AI장애")) return send(503, { error: { code: 503, message: "unavailable", status: "UNAVAILABLE" } });
    console.log("[gemini 요청]", JSON.stringify(body.contents));
    const prompt = JSON.stringify(body.contents);
    const setting_event = prompt.includes("전날 잠을 설쳤다") ? "전날 잠을 설쳤다" : prompt.includes("배가 아프다고 함") ? "배가 아프다고 함" : "";
    // 진짜 모델에 지시한 대로, 교사 글에 있는 A·B·C 는 근거 구절을 옮기고 없는 칸은 추론했다고 밝힌다.
    // 일부러 "C 는 추론하지 않았다"고 거짓으로 답하게 하려면 서술에 "근거 없이 단정"을 넣는다.
    const PHRASES = {
      antecedent: ["받아쓰기 시작 안내를 받음", "받아쓰기를 하자", "받아쓰기 도중", "블록을 가져감"],
      behavior: ["책상 밑으로 들어갔다", "책상 밑으로 들어감", "손으로 밀었다", "공책을 덮었다"],
      consequence: ["스스로 나왔다", "과제를 잠시 치움", "교사가 다가가 말을 걸었다"],
    } as const;
    const evidence = Object.fromEntries(Object.entries(PHRASES).map(([k, list]) => [k, list.find((x) => prompt.includes(x)) ?? ""]));
    const lying = prompt.includes("근거 없이 단정");
    const inferred = [...Object.keys(PHRASES).filter((k) => !evidence[k] && !lying), "place"];
    const need_guidance = /가장 높은 욕구: (?!두드러진)/.test(prompt) ? "(로컬 가짜 응답) 받아쓰기 시작 전에 과제 순서를 고르게 해 자유 욕구를 긍정 방향으로 채웁니다." : "";
    const text = JSON.stringify(prompt.includes("현재 기록 맥락") ? { ...DRAFT, setting_event, inferred_fields: inferred, need_guidance, evidence } : NARRATIVE);
    return send(200, { candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }] });
  }
  if (url.pathname === "/auth/v1/token") {
    const u = USERS.find((x) => x.email === body.email && x.password === body.password);
    if (!u) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
    if (u.banned) return send(400, { code: 400, error_code: "user_banned", msg: "User is banned" });
    u.last_sign_in_at = new Date().toISOString();
    return send(200, { access_token: tokenFor(u.id), token_type: "bearer", expires_in: 3600, expires_at: expires(), refresh_token: "local", user: publicUser(u) });
  }
  if (url.pathname.startsWith("/auth/v1/admin/users")) {
    if (req.headers.authorization !== `Bearer ${SECRET}`) return send(403, { error_code: "not_admin", msg: "User not allowed" });
    const id = url.pathname.split("/")[5];
    if (!id && req.method === "GET") return send(200, { users: USERS.map(publicUser), aud: "authenticated" });
    if (!id) {
      if (USERS.some((u) => u.email === body.email)) return send(422, { code: 422, error_code: "email_exists", msg: "exists" });
      const made: LocalUser = { id: crypto.randomUUID(), email: body.email, password: body.password, app_metadata: body.app_metadata, created_at: new Date().toISOString() };
      USERS.push(made);
      await db.query("insert into auth.users (id, email) values ($1, $2)", [made.id, made.email]);
      return send(200, publicUser(made));
    }
    const target = USERS.find((u) => u.id === id);
    if (!target) return send(404, { code: 404, error_code: "user_not_found", msg: "not found" });
    if (req.method === "DELETE") {
      USERS.splice(USERS.indexOf(target), 1);
      await db.query("delete from auth.users where id = $1", [id]);
      return send(200, {});
    }
    if (req.method === "PUT") {
      if (body.password) target.password = body.password;
      if (body.ban_duration) target.banned = body.ban_duration !== "none";
      target.app_metadata = { ...target.app_metadata, ...body.app_metadata };
    }
    return send(200, publicUser(target));
  }
  const user = userOf(req);
  if (url.pathname === "/auth/v1/user") return user ? send(200, publicUser(user)) : send(401, { msg: "invalid" });
  if (url.pathname === "/auth/v1/logout") return send(204);

  try {
    const result = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user.id }) : ""]);
      await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
      const [, , , name, fn] = url.pathname.split("/");
      const keys = Object.keys(body ?? {});
      if (name === "rpc") {
        const args = keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(", ");
        return (await tx.query<{ v: unknown }>(`select public.${ident(fn)}(${args}) as v`, keys.map((k) => body[k]))).rows[0].v;
      }
      const table = `public.${ident(name)}`;
      const params: unknown[] = [];
      const bind = (v: unknown) => `$${params.push(v)}`;
      const where = [...q].filter(([k]) => !RESERVED.has(k)).map(([k, v]) => {
        const dot = v.indexOf(".");
        return `${ident(k)} ${OPS[v.slice(0, dot)]} ${bind(v.slice(dot + 1))}`;
      });
      const clause = where.length ? ` where ${where.join(" and ")}` : "";
      if (req.method === "GET") {
        const [by, dir] = q.get("order")?.split(".") ?? [];
        const select = q.get("select") ?? "*";
        const cols = select === "*" ? "*" : select.split(",").map(ident).join(", ");
        const order = by ? ` order by ${ident(by)} ${dir === "desc" ? "desc" : "asc"}` : "";
        return (await tx.query(`select ${cols} from ${table}${clause}${order} limit ${Number(q.get("limit") ?? 1000)}`, params)).rows;
      }
      if (req.method === "DELETE") return (await tx.query(`delete from ${table}${clause} returning *`, params)).rows;
      if (req.method === "PATCH") return (await tx.query(`update ${table} set ${keys.map((k) => `${ident(k)} = ${bind(body[k])}`).join(", ")}${clause} returning *`, params)).rows;
      const conflict = q.get("on_conflict");
      const upsert = conflict ? ` on conflict (${conflict.split(",").map(ident).join(", ")}) do update set ${keys.map((k) => `${ident(k)} = excluded.${ident(k)}`).join(", ")}` : "";
      return (await tx.query(`insert into ${table} (${keys.map(ident).join(", ")}) values (${keys.map((k) => bind(body[k])).join(", ")})${upsert} returning *`, params)).rows;
    });
    send(200, req.headers.accept?.includes("vnd.pgrst.object") ? (result as unknown[])[0] : result);
  } catch (e) {
    const err = e as { code?: string; message: string };
    send(err.code === "42501" ? 403 : 400, { code: err.code, message: err.message });
  }
}).listen(PORT, () => console.log(`로컬 대역 서버: http://localhost:${PORT} (teacher@example.com / local-only)`));
