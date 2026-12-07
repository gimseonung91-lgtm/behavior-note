import "server-only";
import { ApiError as GeminiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ApiError } from "./http";
import type { Supabase } from "./supabase";

const models = () => [
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite",
];
const MANUAL = "아래에서 직접 작성해 저장할 수 있습니다.";

/**
 * Gemini 를 호출하고 스키마로 검증한 결과만 돌려준다.
 * 첫 모델이 한도 초과·장애·형식 오류면 예비 모델로 한 번 더 시도한다.
 */
export async function generate<S extends z.ZodType>(supabase: Supabase, opts: { system: string; prompt: string; schema: S }): Promise<z.output<S>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new ApiError(503, `AI 키가 설정되지 않았습니다. ${MANUAL}`, { code: "ai_unavailable" });

  const { data: allowed, error } = await supabase.rpc("consume_ai_quota");
  if (error) throw new ApiError(503, `AI 사용량을 확인하지 못했습니다. ${MANUAL}`, { code: "ai_unavailable" });
  if (!allowed) throw new ApiError(429, `오늘 AI 사용 횟수(30회)를 모두 썼습니다. ${MANUAL}`, { code: "ai_unavailable" });

  const ai = new GoogleGenAI({ apiKey });
  let limited = false;
  for (const model of models()) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: opts.prompt,
        config: {
          systemInstruction: opts.system,
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(opts.schema),
          abortSignal: AbortSignal.timeout(25_000),
        },
      });
      return opts.schema.parse(JSON.parse(res.text ?? ""));
    } catch (e) {
      const status = e instanceof GeminiError ? e.status : undefined;
      limited ||= status === 429;
      console.error("[gemini]", model, status ?? (e instanceof Error ? e.name : "unknown"));
      if (status === 401 || status === 403) break; // 키 문제는 다른 모델로도 해결되지 않는다.
    }
  }
  throw new ApiError(503, `${limited ? "구글 무료 사용 한도를 넘었습니다." : "AI가 지금 응답하지 않습니다."} ${MANUAL}`, { code: "ai_unavailable" });
}
