import { z } from "zod";
import { strategiesFor } from "@/lib/knowledge/strategies";
import { FUNCTION_KEYS } from "@/lib/constants";
import { limitNote, nextSteps, templateNarrative } from "@/lib/narrative";
import { reportQuerySchema, reportSaveSchema } from "@/lib/schemas";
import { generate } from "@/lib/server/gemini";
import { ApiError, dbCheck, guardPrivacy, readJson, route } from "@/lib/server/http";
import { REPORT_SYSTEM, reportPrompt } from "@/lib/server/prompts";
import { requireUser, type Supabase } from "@/lib/server/supabase";
import { computeStats, type StatRecord } from "@/lib/stats";
import { monthRange, shiftMonth } from "@/lib/time";
import type { Student } from "@/lib/types";

export const maxDuration = 60;

const narrativeSchema = z.object({
  summary: z.string().min(1).max(1200).describe("이달의 요약"),
  interpretation: z.string().min(1).max(1200).describe("행동의 기능과 발생 상황 해석"),
  strategy_ids: z.array(z.string()).max(6).describe("다음 달에 쓸 전략 ID"),
});

async function loadStats(supabase: Supabase, student_id: string, month: string) {
  const fetchMonth = async (m: string) => {
    const { from, to } = monthRange(m);
    const { data, error } = await supabase.from("record_details").select("*").eq("student_id", student_id).gte("occurred_at", from).lt("occurred_at", to).limit(1000);
    dbCheck(error);
    return (data ?? []) as StatRecord[];
  };
  const [now, prev] = await Promise.all([fetchMonth(month), fetchMonth(shiftMonth(month, -1))]);
  return computeStats(now, prev);
}

async function saveReport(supabase: Supabase, row: Record<string, unknown>) {
  const { data, error } = await supabase.from("monthly_reports").upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "student_id,month" }).select();
  dbCheck(error);
  return data![0];
}

/** 통계는 항상 현재 기록으로 다시 계산한다. 저장된 글이 예전 통계로 쓰였으면 stale 로 알린다. */
export const GET = route(async (req) => {
  const { supabase } = await requireUser();
  const q = reportQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const stats = await loadStats(supabase, q.student_id, q.month);
  const { data, error } = await supabase.from("monthly_reports").select("*").eq("student_id", q.student_id).eq("month", q.month);
  dbCheck(error);
  const report = data?.[0] ?? null;
  const stale = !!report && (report.stats.incidents !== stats.incidents || report.stats.records !== stats.records || JSON.stringify(Object.entries(report.stats.byFunction).sort()) !== JSON.stringify(Object.entries(stats.byFunction).sort()));
  return { stats, report, stale };
});

/** 보고서 글 생성. AI 가 실패하면 통계 문장으로 대신한다. */
export const POST = route(async (req) => {
  const { supabase } = await requireUser();
  const q = await readJson(req, reportQuerySchema);
  const { data: students, error } = await supabase.from("students").select("*").eq("id", q.student_id);
  dbCheck(error);
  const student = students?.[0] as Student | undefined;
  if (!student) throw new ApiError(404, "학생을 찾을 수 없습니다.");
  const stats = await loadStats(supabase, q.student_id, q.month);

  let narrative = templateNarrative(q.month, stats);
  let source = "template";
  let notice: string | undefined;
  if (stats.records) {
    try {
      const n = await generate(supabase, { system: REPORT_SYSTEM, prompt: reportPrompt(student, q.month, stats), schema: narrativeSchema });
      const allowed = FUNCTION_KEYS.filter((k) => stats.recordsByFunction[k]).flatMap((k) => strategiesFor(k) as string[]);
      const picked = [...new Set(n.strategy_ids)].filter((id) => allowed.includes(id)).slice(0, 4);
      narrative = `[이달의 요약]\n${n.summary}\n\n[행동의 기능과 발생 상황]\n${n.interpretation} ${limitNote(stats)}\n\n[다음 달 지원 방향]\n${nextSteps(stats, picked.length ? picked : undefined)}`;
      source = "ai";
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      notice = "AI를 쓸 수 없어 통계를 바탕으로 기본 문장을 만들었습니다. 잠시 후 다시 만들면 AI가 쓸 수 있습니다.";
    }
  }
  return { stats, report: await saveReport(supabase, { ...q, stats, narrative, source }), stale: false, notice };
});

/** 교사가 고친 보고서 저장 */
export const PUT = route(async (req) => {
  const { supabase } = await requireUser();
  const { confirmNames, ...q } = await readJson(req, reportSaveSchema);
  guardPrivacy(confirmNames, q.narrative);
  const stats = await loadStats(supabase, q.student_id, q.month);
  return { stats, report: await saveReport(supabase, { ...q, stats, source: "edited" }), stale: false };
});

export const DELETE = route(async (req) => {
  const { supabase } = await requireUser();
  const q = reportQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const { error } = await supabase.from("monthly_reports").delete().eq("student_id", q.student_id).eq("month", q.month);
  dbCheck(error);
});
