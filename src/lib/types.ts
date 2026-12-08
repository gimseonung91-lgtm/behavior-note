import type { COMMUNICATIONS, Confidence, DisabilityKey, FunctionKey, SCHOOL_LEVELS } from "./constants";
import type { AiDraft, StrategyRecommendation } from "./schemas";
import type { MonthlyStats } from "./stats";

export interface Student {
  id: string;
  alias: string;
  disability: DisabilityKey;
  school_level: keyof typeof SCHOOL_LEVELS;
  communication: keyof typeof COMMUNICATIONS;
  is_sample: boolean;
}
export interface RecordDetail {
  id: string;
  student_id: string;
  alias: string;
  disability: DisabilityKey;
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
}
export interface ReportData {
  stats: MonthlyStats;
  report: { narrative: string; source: "ai" | "template" | "edited"; updated_at: string } | null;
  stale: boolean;
}
