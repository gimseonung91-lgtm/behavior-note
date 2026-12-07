import { refineDraft } from "@/lib/analysis";
import type { FunctionKey } from "@/lib/constants";
import { maskAliases } from "@/lib/privacy";
import { aiDraftSchema, analyzeSchema } from "@/lib/schemas";
import { generate } from "@/lib/server/gemini";
import { ApiError, dbCheck, guardPrivacy, readJson, route } from "@/lib/server/http";
import { ANALYZE_SYSTEM, analyzePrompt } from "@/lib/server/prompts";
import { requireUser } from "@/lib/server/supabase";
import type { Student } from "@/lib/types";

export const maxDuration = 60;

/** 자연어 서술 → ABC 초안 + 기능 가설. 저장하지 않고 초안만 돌려준다. */
export const POST = route(async (req) => {
  const { supabase } = await requireUser();
  const { student_id, text, confirmNames } = await readJson(req, analyzeSchema);
  guardPrivacy(confirmNames, text);

  const { data: students, error } = await supabase.from("students").select("*");
  dbCheck(error);
  const all = (students ?? []) as Student[];
  const student = all.find((s) => s.id === student_id);
  if (!student) throw new ApiError(404, "학생을 찾을 수 없습니다.");

  const { data: prior, error: priorError } = await supabase.from("record_details").select("function").eq("student_id", student_id).order("occurred_at", { ascending: false }).limit(10);
  dbCheck(priorError);
  const functions = (prior ?? []).map((p) => p.function as FunctionKey);

  const masked = maskAliases(text, student.alias, all.filter((s) => s !== student).map((s) => s.alias));
  const draft = await generate(supabase, { system: ANALYZE_SYSTEM, prompt: analyzePrompt(student, masked, functions), schema: aiDraftSchema });
  return { draft: refineDraft(draft, functions, text) };
});
