import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkPrivacy } from "../privacy";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** 모든 API 가 같은 형식({ error })으로 실패하게 한다. 입력 원문은 로그에 남기지 않는다. */
export function route<C>(handler: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      // 다른 사이트의 화면이 로그인 쿠키를 빌려 요청하지 못하게 한다(SameSite 쿠키와 이중 방어).
      const origin = req.headers.get("origin");
      if (req.method !== "GET" && origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.get("host"))) throw new ApiError(403, "허용되지 않은 요청입니다.");
      return NextResponse.json((await handler(req, ctx)) ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
      if (e instanceof z.ZodError) return NextResponse.json({ error: e.issues[0]?.message ?? "입력값을 확인해 주세요.", field: e.issues[0]?.path.join(".") }, { status: 400 });
      console.error("[api]", new URL(req.url).pathname, e instanceof Error ? e.name : "unknown");
      return NextResponse.json({ error: "잠시 후 다시 시도해 주세요. 문제가 계속되면 관리자에게 알려 주세요." }, { status: 500 });
    }
  };
}

export async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "요청 형식이 올바르지 않습니다.");
  }
  return schema.parse(body);
}

export const uuidParam = async (params: Promise<{ id: string }>) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, "찾을 수 없습니다.");
  return id;
};

/** 저장·AI 전송 전 공통 관문. 식별정보는 막고, 이름 의심은 교사 확인을 받는다. */
export function guardPrivacy(confirmed: boolean, ...texts: (string | null | undefined)[]) {
  const { blocked, nameSuspects } = checkPrivacy(...texts);
  if (blocked.length) throw new ApiError(422, `${blocked.join(", ")}로 보이는 내용이 있어 중단했습니다. 지운 뒤 다시 시도해 주세요.`, { code: "privacy_blocked" });
  if (nameSuspects.length && !confirmed)
    throw new ApiError(409, `이름이나 학교명일 수 있는 낱말이 있습니다: ${nameSuspects.join(", ")}`, { code: "name_suspect", names: nameSuspects });
}

/** DB 오류를 사용자용 문장으로 바꾼다. */
export function dbCheck(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === "23505") throw new ApiError(409, "이미 같은 별칭이 있습니다. 다른 별칭을 써 주세요.");
  if (error.code === "23503" || error.code === "42501") throw new ApiError(404, "학생이나 기록을 찾을 수 없습니다.");
  if (error.code === "23514") throw new ApiError(400, "입력값이 허용 범위를 벗어났습니다.");
  console.error("[db]", error.code);
  throw new ApiError(500, "데이터베이스 처리 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.");
}
