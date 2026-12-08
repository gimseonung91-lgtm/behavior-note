import "server-only";
import { ApiError as GeminiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ApiError } from "./http";
import type { Supabase } from "./supabase";

const models = () => [
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite",
];
const CALL_MS = 15_000; // 보통 6~8초면 끝난다. 늦으면 기다리지 않고 다음 모델로 넘어간다.
const TOTAL_MS = 50_000; // 서버 제한(60초) 안에 안내까지 돌려준다.
const MANUAL = "아래에서 직접 작성해 저장할 수 있습니다.";

/**
 * Gemini 를 호출하고 스키마로 검증한 결과만 돌려준다.
 * 첫 모델이 한도 초과·장애·형식 오류면 예비 모델로 넘어가고, 둘 다 실패하면 남은 시간 안에서 한 바퀴 더 시도한다.
 */
export async function generate<S extends z.ZodType>(supabase: Supabase, opts: { system: string; prompt: string; schema: S }): Promise<z.output<S>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new ApiError(503, `AI 키가 설정되지 않았습니다. ${MANUAL}`, { code: "ai_unavailable" });

  const { data: allowed, error } = await supabase.rpc("consume_ai_quota");
  if (error) throw new ApiError(503, `AI 사용량을 확인하지 못했습니다. ${MANUAL}`, { code: "ai_unavailable" });
  if (!allowed) throw new ApiError(429, `오늘 AI 사용 횟수(30회)를 모두 썼습니다. ${MANUAL}`, { code: "ai_unavailable" });

  const ai = new GoogleGenAI({ apiKey });
  const deadline = Date.now() + TOTAL_MS;
  const exhausted = new Set<string>();
  for (const [i, model] of [...models(), ...models()].entries()) {
    if (exhausted.has(model)) continue; // 한도를 넘은 모델은 다시 불러도 소용없다.
    if (i === models().length) await new Promise((r) => setTimeout(r, 1500)); // 잠깐 붐비는 경우를 넘긴다.
    const left = deadline - Date.now();
    if (left < 5000) break;
    try {
      const res = await ai.models.generateContent({
        model,
        contents: opts.prompt,
        config: {
          systemInstruction: opts.system,
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(opts.schema),
          abortSignal: AbortSignal.timeout(Math.min(CALL_MS, left)),
        },
      });
      return opts.schema.parse(JSON.parse(res.text ?? ""));
    } catch (e) {
      const status = e instanceof GeminiError ? e.status : undefined;
      if (status === 429) exhausted.add(model);
      console.error("[gemini]", model, status ?? (e instanceof Error ? e.name : "unknown"));
      if (status === 401 || status === 403) break; // 키 문제는 다른 모델로도 해결되지 않는다.
    }
  }
  throw new ApiError(503, `${exhausted.size ? "구글 무료 사용 한도를 넘었습니다." : "AI가 지금 응답하지 않습니다."} ${MANUAL}`, { code: "ai_unavailable" });
}
