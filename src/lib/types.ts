import type { COMMUNICATIONS, Confidence, DisabilityKey, FunctionKey, InferableKey, SCHOOL_LEVELS } from "./constants";
import type { AiDraft, NeedGuidance, StrategyRecommendation } from "./schemas";
import type { MonthlyStats } from "./stats";

export interface Student {
  id: string;
  alias: string;
  /** 주장애 */
  disability: DisabilityKey;
  /** 수반장애 */
  co_disabilities: DisabilityKey[];
  school_level: keyof typeof SCHOOL_LEVELS;
  communication: keyof typeof COMMUNICATIONS;
  is_sample: boolean;
  /** 욕구 관찰 문항의 답. 아직 답하지 않은 문항은 null, 하나도 답하지 않았으면 null */
  needs_answers: (number | null)[] | null;
  traits: string;
}
export interface RecordDetail {
  id: string;
  student_id: string;
  alias: string;
  disability: DisabilityKey;
  co_disabilities?: DisabilityKey[] | null;
  occurred_at: string;
  place: string;
  raw_text: string;
  setting_event: string;
  antecedent: string;
  behavior: string;
  consequence: string;
  frequency: number;
  duration_min: number | null;
  intensity: number;
  source: "ai" | "manual" | "sample";
  ai_draft: AiDraft | null;
  function: FunctionKey;
  confidence: Confidence;
  rationale: string;
  replacement_behaviors: { behavior: string; how: string; used?: number | null }[];
  strategy_ids: string[];
  strategy_recommendations: StrategyRecommendation[];
  needs_check: string[];
  teacher_note: string;
  inferred_fields: InferableKey[];
  need_guidance: NeedGuidance | null;
}
export interface ReportData {
  stats: MonthlyStats;
  report: { narrative: string; source: "ai" | "template" | "edited"; updated_at: string } | null;
  stale: boolean;
}
