import type { AiDraft, NeedGuidance, RecordInput } from "./schemas";
import { isoToLocalInput } from "./time";
import type { RecordDetail } from "./types";

/** 편집 화면의 값. occurred_at 은 입력칸 형식(한국 시간)으로 들고 있다가 저장할 때 ISO 로 바꾼다. */
export type EditorValue = Pick<RecordInput, "record" | "analysis">;

export const emptyValue = (student_id: string, raw_text: string): EditorValue => ({
  record: { student_id, occurred_at: isoToLocalInput(new Date()), place: "", raw_text, setting_event: "", antecedent: "", behavior: "", consequence: "", frequency: 1, duration_min: null, intensity: 1 },
  analysis: { source: "manual", ai_draft: null, function: "unclear", confidence: "low", rationale: "", replacement_behaviors: [], strategy_ids: ["observe", "health"], strategy_recommendations: [], needs_check: [], teacher_note: "", inferred_fields: [], need_guidance: null },
});

export const fromDraft = (v: EditorValue, d: AiDraft, need_guidance: NeedGuidance | null = null): EditorValue => ({
  record: { ...v.record, place: d.place || v.record.place, setting_event: d.setting_event || v.record.setting_event, antecedent: d.antecedent, behavior: d.behavior, consequence: d.consequence, frequency: d.frequency, duration_min: d.duration_min, intensity: d.intensity },
  analysis: { source: "ai", ai_draft: d, function: d.function, confidence: d.confidence, rationale: d.rationale, replacement_behaviors: d.replacement_behaviors, strategy_ids: d.strategy_ids, strategy_recommendations: d.strategy_guidance.map((x) => ({ ...x, personalized: x.personalized ?? false })), needs_check: d.needs_check, teacher_note: "", inferred_fields: d.inferred_fields, need_guidance },
});

export const fromDetail = (r: RecordDetail): EditorValue => ({
  record: { student_id: r.student_id, occurred_at: isoToLocalInput(r.occurred_at), place: r.place, raw_text: r.raw_text, setting_event: r.setting_event, antecedent: r.antecedent, behavior: r.behavior, consequence: r.consequence, frequency: r.frequency, duration_min: r.duration_min == null ? null : Number(r.duration_min), intensity: r.intensity },
  // 수정할 때 출처와 AI 초안은 DB 에 있는 값이 유지된다.
  analysis: { source: r.source === "ai" ? "ai" : "manual", ai_draft: r.ai_draft, function: r.function, confidence: r.confidence, rationale: r.rationale, replacement_behaviors: r.replacement_behaviors, strategy_ids: r.strategy_ids, strategy_recommendations: r.strategy_recommendations ?? [], needs_check: r.needs_check, teacher_note: r.teacher_note, inferred_fields: r.inferred_fields ?? [], need_guidance: r.need_guidance ?? null },
});
