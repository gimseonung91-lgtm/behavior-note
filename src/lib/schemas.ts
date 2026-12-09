import { z } from "zod";
import { COMMUNICATIONS, CONFIDENCES, DISABILITY_KEYS, FUNCTION_KEYS, SCHOOL_LEVELS, keysOf } from "./constants";
import { getStrategy } from "./knowledge/strategies";

const text = (max: number) => z.string().trim().max(max, `${max}자 이하로 입력해 주세요.`);
const required = (max: number, name: string) => text(max).min(1, `${name} 입력해 주세요.`);
const confirmNames = z.boolean().default(false);

export const loginSchema = z.object({ login: z.string().trim().min(1, "아이디를 입력해 주세요.").max(200), password: z.string().min(1, "비밀번호를 입력해 주세요.").max(200) });

export const studentSchema = z.object({
  alias: required(20, "별칭을"),
  disability: z.enum(DISABILITY_KEYS),
  school_level: z.enum(keysOf(SCHOOL_LEVELS)),
  communication: z.enum(keysOf(COMMUNICATIONS)),
  confirmNames,
});

export const analyzeSchema = z.object({
  student_id: z.uuid("학생을 선택해 주세요."),
  text: text(1000).min(10, "상황을 10자 이상 적어 주세요."),
  context: z.object({
    setting_event: text(500).default(""),
    antecedent: text(500).default(""),
    behavior: text(500).default(""),
    consequence: text(500).default(""),
    place: text(40).default(""),
    frequency: z.number().int().min(1).max(200).optional(),
    duration_min: z.number().min(0).max(600).nullable().optional(),
    intensity: z.number().int().min(1).max(3).optional(),
    strategy_ids: z.array(z.string().max(40)).max(10).default([]),
  }).optional(),
  confirmNames,
});
export type AnalyzeContext = z.infer<typeof analyzeSchema>["context"];

export const replacementSchema = z.object({ behavior: required(200, "대체행동을"), how: text(400),
  /** 이 상황이 시작되어 끝날 때까지 학생이 스스로 쓴 횟수. null 이나 빈 값은 "보지 못함", 0 은 "쓰지 않음"이라 서로 다르다. */
  used: z.number().int("횟수는 정수로 적어 주세요.").min(0).max(200).nullable().optional(),
});

const strategyRecommendationSchema = z.object({
  strategy_id: z.string().refine((id) => !!getStrategy(id), "알 수 없는 전략입니다."),
  recommendation: required(1000, "상황별 적용 조언을"),
  personalized: z.boolean().default(false),
});
export type StrategyRecommendation = z.infer<typeof strategyRecommendationSchema>;

/** AI 가 돌려줘야 하는 형식. 같은 스키마로 요청하고 다시 검증한다. */
export const aiDraftSchema = z.object({
  setting_event: z.string().max(500).describe("배경사건. 입력에 없으면 빈 문자열"),
  antecedent: z.string().max(500).describe("행동 직전에 일어난 일. 입력에 없으면 빈 문자열"),
  behavior: z.string().max(500).describe("관찰·측정 가능한 말로 쓴 행동. 해석·감정 추측 금지"),
  consequence: z.string().max(500).describe("행동 직후의 주변 반응과 결과. 입력에 없으면 빈 문자열"),
  place: z.string().max(40).describe("장소. 입력에 없으면 빈 문자열"),
  frequency: z.number().int().min(1).max(200).describe("횟수. 모르면 1"),
  duration_min: z.number().min(0).max(600).nullable().describe("지속 시간(분). 모르면 null"),
  intensity: z.number().int().min(1).max(3).describe("1 약함, 2 보통, 3 강함(다칠 위험)"),
  function: z.enum(FUNCTION_KEYS),
  confidence: z.enum(keysOf(CONFIDENCES)),
  rationale: z.string().max(1000).describe("A-B-C의 어떤 단서로 추론했는지 2~4문장. 다른 가능성도 한 문장"),
  replacement_behaviors: z.array(z.object({ behavior: z.string().min(1).max(200), how: z.string().max(400) })).min(1).max(3),
  strategy_ids: z.array(z.string()).max(10),
  strategy_guidance: z.array(z.object({ strategy_id: z.string(), recommendation: z.string().max(1000), personalized: z.boolean().optional() })).max(10),
  needs_check: z.array(z.string().max(200)).max(5).describe("가설 확인에 필요한데 입력에 없는 정보를 묻는 질문"),
});
export type AiDraft = z.infer<typeof aiDraftSchema>;

/** 저장해 둔 초안. 전략별 조언이 생기기 전에 만든 초안에는 strategy_guidance 가 없다. */
const storedDraftSchema = aiDraftSchema.extend({ strategy_guidance: aiDraftSchema.shape.strategy_guidance.default([]) });

export const recordSchema = z.object({
  record: z.object({
    student_id: z.uuid("학생을 선택해 주세요."),
    occurred_at: z.iso.datetime({ message: "발생 일시를 확인해 주세요." }).refine((v) => new Date(v).getTime() <= Date.now() + 5 * 60_000, "미래 시각은 기록할 수 없습니다."),
    place: text(40),
    raw_text: text(1000),
    setting_event: text(500),
    antecedent: required(500, "선행사건(A)을"),
    behavior: required(500, "행동(B)을"),
    consequence: required(500, "후속결과(C)를"),
    frequency: z.number().int().min(1, "횟수는 1 이상이어야 합니다.").max(200),
    duration_min: z.number().min(0).max(600).nullable(),
    intensity: z.number().int().min(1).max(3),
  }),
  analysis: z.object({
    source: z.enum(["ai", "manual"]),
    ai_draft: storedDraftSchema.nullable(),
    function: z.enum(FUNCTION_KEYS),
    confidence: z.enum(keysOf(CONFIDENCES)),
    rationale: text(1000),
    replacement_behaviors: z.array(replacementSchema).max(5),
    strategy_ids: z.array(z.string().refine((id) => !!getStrategy(id), "알 수 없는 전략입니다.")).max(10),
    strategy_recommendations: z.array(strategyRecommendationSchema).max(10).default([]),
    needs_check: z.array(text(200)).max(5),
    teacher_note: text(1000),
  }).transform((a) => (a.function === "unclear" ? { ...a, confidence: "low" as const } : a)),
  confirmNames,
});
export type RecordInput = z.infer<typeof recordSchema>;

export const monthSchema = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "달을 확인해 주세요.");
export const reportQuerySchema = z.object({ student_id: z.uuid("학생을 선택해 주세요."), month: monthSchema });
export const reportSaveSchema = reportQuerySchema.extend({ narrative: required(5000, "보고서 내용을"), confirmNames });
