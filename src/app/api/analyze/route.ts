import { hasHealthClue, refineDraft } from "@/lib/analysis";
import type { FunctionKey, InferableKey } from "@/lib/constants";
import { maskAliases } from "@/lib/privacy";
import { aiDraftSchema, analyzeSchema, type AiDraft, type NeedGuidance } from "@/lib/schemas";
import { supportPlan } from "@/lib/knowledge/comorbidity";
import { HEALTH_FIRST, needProfile, templateNeedGuidance, type NeedProfile } from "@/lib/knowledge/needs";
import { getStrategy } from "@/lib/knowledge/strategies";
import { generate } from "@/lib/server/gemini";
import { ApiError, dbCheck, guardPrivacy, readJson, route } from "@/lib/server/http";
import { ANALYZE_SYSTEM, analyzePrompt, needsPrompt } from "@/lib/server/prompts";
import { requireUser } from "@/lib/server/supabase";
import type { Student } from "@/lib/types";

export const maxDuration = 60;

/** 교사가 아직 확인하지 않은 A·B·C 추론이 남은 기록. 그 기능은 '교사가 확인한 기능'으로 세지 않는다. */
const unconfirmed = (inferred: InferableKey[] | null | undefined) => (inferred ?? []).some((k) => k === "antecedent" || k === "behavior" || k === "consequence");

/** 자연어 서술 → ABC 초안 + 기능 가설. 저장하지 않고 초안만 돌려준다. */
export const POST = route(async (req) => {
  const { supabase } = await requireUser();
  const { student_id, text, context, confirmNames } = await readJson(req, analyzeSchema);
  const contextText = Object.values(context ?? {}).filter((value): value is string => typeof value === "string");
  guardPrivacy(confirmNames, text, ...contextText);

  const { data: students, error } = await supabase.from("students").select("*");
  dbCheck(error);
  const all = (students ?? []) as Student[];
  const student = all.find((s) => s.id === student_id);
  if (!student) throw new ApiError(404, "학생을 찾을 수 없습니다.");
  // 학생 특징 메모도 분석 때마다 구글로 가므로, 저장할 때와 같이 다시 점검한다.
  // 이름 의심 낱말은 학생을 저장할 때 이미 확인받았으므로, 여기서는 전화번호 같은 확실한 식별정보만 막는다.
  guardPrivacy(true, student.traits ?? "");

  const { data: prior, error: priorError } = await supabase.from("record_details").select("function, inferred_fields").eq("student_id", student_id).order("occurred_at", { ascending: false }).limit(10);
  dbCheck(priorError);
  const functions = (prior ?? []).filter((p) => !unconfirmed(p.inferred_fields)).map((p) => p.function as FunctionKey);

  const others = all.filter((s) => s !== student).map((s) => s.alias);
  const mask = (value: string) => maskAliases(value, student.alias, others);
  const masked = mask(text);
  const maskedContext = context ? { ...context, setting_event: mask(context.setting_event), antecedent: mask(context.antecedent), behavior: mask(context.behavior), consequence: mask(context.consequence), place: mask(context.place), strategy_ids: context.strategy_ids.filter((id) => !!getStrategy(id)) } : undefined;
  const profile = needProfile(student.needs_answers);
  const needs = needsPrompt(profile, mask(student.traits ?? ""));
  const raw = await generate(supabase, { system: ANALYZE_SYSTEM, prompt: analyzePrompt(student, masked, functions, maskedContext, needs), schema: aiDraftSchema });
  // AI 가 본 글(별칭을 가린 서술과 맥락)에 근거 구절이 있는지 확인해 추론한 칸을 정한다.
  const source = [masked, maskedContext?.setting_event, maskedContext?.antecedent, maskedContext?.behavior, maskedContext?.consequence].filter(Boolean).join("\n");
  const fullText = [text, ...contextText].join("\n");
  const draft = refineDraft(raw, functions, fullText, context?.strategy_ids, { provided: context, source, prefer: supportPlan(student.disability, student.co_disabilities).prefer });
  return { draft, need_guidance: needGuidanceOf(profile, draft, hasHealthClue({ ...draft, raw_text: fullText })) };
});

/**
 * 가장 높은 욕구가 있을 때만 만든다. AI 가 쓰지 않았으면 지식 목록의 문구로 채운다.
 * 건강 단서가 있거나 신체적 불편으로 추정했으면 건강 확인을 맨 앞에 둔다.
 */
function needGuidanceOf(profile: NeedProfile | null, draft: AiDraft, healthClue: boolean): NeedGuidance | null {
  // 기능 판단을 보류했으면 맞출 기능이 없다. 욕구가 기능 설명을 대신하는 것처럼 읽히지 않게 만들지 않는다.
  if (!profile?.top.length || draft.function === "unclear") return null;
  const written = draft.need_guidance.trim();
  // AI 가 이미 첫 문장에서 건강 확인을 썼으면 같은 뜻의 문장을 또 붙이지 않는다.
  const firstSentence = written.split(/(?<=[.!?。])\s/)[0] ?? "";
  const healthFirst = (healthClue || draft.function === "physical") && !/건강/.test(firstSentence);
  const guidance = written ? (healthFirst ? `${HEALTH_FIRST}\n${written}`.slice(0, 1000) : written) : templateNeedGuidance(profile, draft.function, healthClue);
  return guidance ? { needs: profile.top, guidance, personalized: !!written, edited: false } : null;
}
