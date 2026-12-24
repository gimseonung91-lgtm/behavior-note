import { INFERABLE, INFERABLE_KEYS, type FunctionKey, type InferableKey } from "./constants";
import { getStrategy, strategiesFor } from "./knowledge/strategies";
import type { AiDraft } from "./schemas";

const SAFETY = [
  /자해|이탈|칼|가위|죽고\s*싶|뛰어내|목을?\s*[조졸]/,
  /때[리렸려림린릴]|던[지졌져짐진질]|발로\s*[차찼참찬]|주먹|꼬집|할[퀴퀸큄켰]|찌[르름른]|찔렀/,
  /밀[치쳤쳐침친]|밀어\s*넘|(?:친구|또래|학생|교사|동생|어깨|등)[을를]?\s*(?:세게\s*)?밀[었어]/,
  /물어뜯|깨[물문]|(?:팔|손|손등|손목|어깨|다리|얼굴|친구|또래|교사)[을를]?\s*(?:세게\s*)?[물문]/,
  /(?:머리|이마|얼굴|뺨)[를을]?\s*(?:[가-힣]+에\s*)?(?:박|때|부딪|찧|치|친|침|쳤)/,
  /피가|출혈|멍이|상처|다[치쳤쳐침친]/,
];
const HEALTH = [
  /아[프파픔픈팠]|통증|두통|복통|치통|생리통|열이\s*[나났있]|발열|구토|토[했함]|설사|변비|배변|감기|기침/,
  /투약|복용|약[을이]?\s*(?:바뀌|바뀜|바뀐|바꾸|바꿨|먹|안|못|빠|줄|늘)|발작|경련/,
  /귀를\s*(?:만지|만짐|잡아당|때)|수면|(?:못|늦게|적게)\s*[잤잠자]|잠을?\s*(?:거의\s*)?(?:못|안|적게|설)/,
];

export type Observed = { setting_event?: string; antecedent?: string; behavior: string; consequence?: string; raw_text?: string };
const allText = (r: Partial<Observed>) => [r.setting_event, r.antecedent, r.behavior, r.consequence, r.raw_text].join("\n");

/** 다칠 위험이 있는 사건인지 규칙으로 확인한다. AI 판단에만 맡기지 않는다. */
export const needsSafetyNotice = (r: Observed & { intensity: number }) => r.intensity >= 3 || SAFETY.some((rule) => rule.test(allText(r)));
/** 통증·질병·수면·투약 단서가 있는지 확인한다. 추정한 기능과 관계없이 건강 확인을 먼저 안내한다. */
export const hasHealthClue = (r: Partial<Observed>) => HEALTH.some((rule) => rule.test(allText(r)));

const SUGGEST_MAX = 4;
/** 기능에 맞는 첫 대체행동 교수 전략(예: 관심·회피·물건은 FCT). 장애 조합이 이것을 기본 추천에서 밀어내지 못하게 한다. */
export const coreTeaching = (fn: FunctionKey) => (strategiesFor(fn) as string[]).find((id) => getStrategy(id)?.kind === "대체행동 교수");

/** 장애 조합상 먼저 고려할 전략을 기능에 맞는 것만 앞으로 옮긴 순서. 화면의 표시와 기본 추천이 같은 순서를 쓴다. */
export function preferOrder(fn: FunctionKey, prefer: readonly string[] = []): string[] {
  const rank = (id: string) => { const i = prefer.indexOf(id); return i < 0 ? prefer.length : i; };
  return (strategiesFor(fn) as string[]).map((id, i) => [id, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([id]) => id);
}

/**
 * 건강 단서가 있으면 건강 확인을 맨 앞에 두고, 행동에 반응하지 않는 절차가 든 DRA 는 기본 추천에서 뺀다.
 * prefer 는 학생의 장애 조합상 먼저 고려할 전략이다. 기능에 맞는 것만 앞으로 옮기되,
 * 기능에 맞는 대체행동 교수(coreTeaching)는 늘 기본 추천에 남긴다. 장애명이 기능평가보다 계획을 앞서 정하지 않게 하기 위해서다.
 */
export function suggestStrategies(fn: FunctionKey, picked: string[], healthClue: boolean, prefer: readonly string[] = []): string[] {
  const allowed = preferOrder(fn, prefer);
  const valid = [...new Set(picked)].filter((id) => allowed.includes(id));
  const ids = valid.length ? valid : allowed;
  const list = (healthClue ? ["health", ...ids.filter((id) => id !== "health" && id !== "dra")] : ids).slice(0, SUGGEST_MAX);
  const core = coreTeaching(fn);
  if (valid.length || !core || list.includes(core)) return list;
  return [...list.slice(0, SUGGEST_MAX - 1), core];
}

const filled = (draft: AiDraft, k: InferableKey) => (k === "duration_min" ? draft.duration_min != null : !!draft[k].trim());
const ABC = ["antecedent", "behavior", "consequence"] as const;
/** 교사가 아직 확인하지 않은 A·B·C 추론이 남은 기록인지. 이런 기록의 기능은 '교사가 확인한 기능'으로 세지 않는다. */
export const hasUnconfirmedAbc = (inferred: readonly string[] | null | undefined) => (inferred ?? []).some((k) => (ABC as readonly string[]).includes(k));
/** 띄어쓰기·문장부호를 빼고 비교한다. AI 가 구절을 옮길 때 생기는 작은 차이를 넘긴다. */
const plain = (s: string) => s.replace(/[\s.,!?·…'"“”‘’()[\]~\-:;]/g, "");

export interface InferOptions {
  /** 교사가 현재 기록 맥락으로 적어 보낸 칸. 이 칸은 추론이 아니다. */
  provided?: Partial<Record<InferableKey, unknown>>;
  /** AI 에 보낸 교사 글(별칭을 가린 서술과 맥락). 주면 A·B·C 의 근거 구절이 이 글에 있는지 확인한다. */
  source?: string;
  /** 학생의 장애 조합상 먼저 고려할 전략(supportPlan().prefer). AI 가 고른 전략이 모두 빠질 때 기본 추천 순서에 쓴다. */
  prefer?: readonly string[];
}

/**
 * 추론한 칸을 정한다. AI 가 밝힌 목록만 믿지 않는다.
 * - 값이 비었거나 교사가 적어 보낸 칸은 추론이 아니다.
 * - AI 가 추론하지 않았다고 한 A·B·C 라도, 근거 구절이 교사 글에 없으면 추론으로 본다.
 */
export function inferredFields(draft: AiDraft, opts: InferOptions = {}): InferableKey[] {
  const provided = opts.provided ?? {};
  const given = (k: InferableKey) => { const v = provided[k]; return typeof v === "string" ? !!v.trim() : v != null; };
  const source = opts.source == null ? null : plain(opts.source);
  // 근거 구절은 교사 글에 그대로 있어야 하고, 너무 짧은 조각("교사")이 아니어야 하며, 채운 칸의 내용과 겹쳐야 한다.
  const unquoted = (k: InferableKey) => {
    if (source == null || !(ABC as readonly string[]).includes(k)) return false;
    const value = plain(draft[k as (typeof ABC)[number]]);
    // 칸 내용이 교사 글에 그대로 있으면(예: '울었다') 짧아도 교사가 쓴 것이다.
    if (value.length >= 2 && source.includes(value)) return false;
    const quote = plain(draft.evidence?.[k as (typeof ABC)[number]] ?? "");
    return quote.length < MIN_QUOTE || !source.includes(quote) || sharedPairs(quote, plain(draft[k as (typeof ABC)[number]])) < 2;
  };
  return INFERABLE_KEYS.filter((k) => filled(draft, k) && !given(k) && (draft.inferred_fields.includes(k) || unquoted(k)));
}

const MIN_QUOTE = 4;
/** 두 글에 함께 나오는 두 글자 묶음의 수. 구절이 채운 칸과 관련 있는지 본다. */
function sharedPairs(a: string, b: string): number {
  const pairs = (s: string) => new Set([...s].slice(0, -1).map((c, i) => c + s[i + 1]));
  const inB = pairs(b);
  return [...pairs(a)].filter((p) => inB.has(p)).length;
}

/** 추론한 A·B·C 에 기댄 가설이라는 것을 근거 끝에 서버가 붙인다. */
export function inferenceNote(inferred: InferableKey[]): string {
  const abc = inferred.filter((k) => (ABC as readonly string[]).includes(k));
  return abc.length ? `※ 이 가설은 교사가 적지 않아 추론한 ${abc.map((k) => INFERABLE[k].label).join("·")}에 기대고 있습니다. 실제와 맞는지 확인해 주세요.` : "";
}
const NOTE_RE = /\s*※ 이 가설은 교사가 적지 않아 추론한 [^※]*?확인해 주세요\./g;
/** 근거 글의 추론 꼬리표를 지금 남은 추론 칸에 맞게 다시 붙인다. 교사가 모두 확인했으면 지운다. */
export function withInferenceNote(rationale: string, inferred: InferableKey[]): string {
  const note = inferenceNote(inferred);
  const body = rationale.replace(NOTE_RE, "").trim();
  return note ? `${body.slice(0, 990 - note.length)} ${note}`.trim() : body;
}

/**
 * AI 초안을 그대로 믿지 않고 서버 규칙으로 다듬는다.
 * - 목록에 없거나 기능에 맞지 않는 전략 ID 제거
 * - 같은 기능으로 확정한 기록이 3건 미만이면 확신 수준을 '보통'까지만 허용
 * - A 나 C 가 비어 있거나, A·B·C 가운데 하나라도 추론해 채웠으면 확신 수준을 '낮음'으로 하고 근거에 밝힘
 */
export function refineDraft(draft: AiDraft, prior: FunctionKey[], raw_text = "", selectedStrategyIds?: string[], opts?: InferOptions): AiDraft {
  const inferred_fields = inferredFields(draft, opts);
  let confidence = draft.confidence;
  if (confidence === "high" && prior.filter((f) => f === draft.function).length < 3) confidence = "medium";
  if (!draft.antecedent.trim() || !draft.consequence.trim() || draft.function === "unclear") confidence = "low";
  if (inferenceNote(inferred_fields)) confidence = "low";
  const rationale = withInferenceNote(draft.rationale, inferred_fields);
  const healthClue = hasHealthClue({ ...draft, raw_text });
  const requested = selectedStrategyIds?.length ? selectedStrategyIds : draft.strategy_ids;
  const allowed = strategiesFor(draft.function) as string[];
  const filtered = [...new Set(requested)].filter((id) => allowed.includes(id) && !(healthClue && id === "dra"));
  // AI 가 고른 전략에도 기능에 맞는 대체행동 교수(예: FCT)를 남긴다. 교사가 직접 고른 전략은 바꾸지 않는다.
  const core = coreTeaching(draft.function);
  const selected = !selectedStrategyIds?.length && filtered.length && core && !filtered.includes(core) ? [...filtered, core] : filtered;
  const strategy_ids = selected.length
    ? [...(healthClue ? ["health"] : []), ...selected.filter((id) => !(healthClue && id === "health"))].slice(0, 10)
    : suggestStrategies(draft.function, draft.strategy_ids, healthClue, opts?.prefer);
  const guidance = new Map(draft.strategy_guidance.map((x) => [x.strategy_id, x.recommendation.trim()]));
  const strategy_guidance = strategy_ids.map((id) => {
    const recommendation = guidance.get(id);
    return {
      strategy_id: id,
      recommendation: recommendation || getStrategy(id)?.how || "현재 상황에 맞는 적용 방법을 교사가 구체적으로 정해 주세요.",
      personalized: !!recommendation,
    };
  });
  const missingGuidance = strategy_guidance.filter((x) => !x.personalized).map((x) => `${getStrategy(x.strategy_id)?.title ?? x.strategy_id} 전략의 기본 안내가 현재 상황에 맞는지 교사가 확인해 주세요.`);
  return { ...draft, confidence, rationale, strategy_ids, strategy_guidance, inferred_fields, needs_check: [...draft.needs_check.slice(0, Math.max(0, 5 - missingGuidance.length)), ...missingGuidance].slice(0, 5) };
}

/** AI 없이 직접 작성할 때 쓰는 기능별 기본 대체행동 */
export const DEFAULT_REPLACEMENTS: Record<FunctionKey, { behavior: string; how: string }[]> = {
  attention: [{ behavior: "손을 들거나 '봐 주세요' 카드로 관심 요청하기", how: "요청하면 바로 눈을 맞추고 반응해 줍니다." }],
  escape: [{ behavior: "'도와주세요' 또는 '쉬고 싶어요'라고 표현하기", how: "표현하면 짧은 휴식이나 도움을 바로 제공합니다." }],
  tangible: [{ behavior: "말·손짓·그림카드로 '주세요'라고 요구하기", how: "요구하면 바로 주고, 익숙해지면 기다리기를 가르칩니다." }],
  sensory: [{ behavior: "비슷한 감각을 주는 안전한 물건이나 활동 사용하기", how: "학생이 좋아하는 감각을 먼저 관찰해 고릅니다." }],
  physical: [{ behavior: "아픈 곳을 가리키거나 '아파요'라고 알리기", how: "몸 그림으로 평소에 연습하고, 알리면 바로 확인해 줍니다." }],
  unclear: [],
};

type Replacement = { behavior: string; how: string; used?: number | null };
/** 교사가 횟수를 적었거나 직접 쓰고 고친 항목인지 본다. 손대지 않은 AI 초안과 기본 문구, 빈 칸은 아니다. */
export function isTeacherWritten(x: Replacement, draft: Replacement[] = []): boolean {
  if (x.used != null) return true;
  const same = (d: Replacement) => d.behavior.trim() === x.behavior.trim() && d.how.trim() === x.how.trim();
  return !!(x.behavior.trim() || x.how.trim()) && ![...draft, ...Object.values(DEFAULT_REPLACEMENTS).flat()].some(same);
}

/** 기능을 바꿀 때의 대체행동. 교사가 적은 것은 남기고 나머지는 새 기능의 기본 문구로 바꾼다. 같은 항목은 두 번 넣지 않는다. */
export function replacementsFor(fn: FunctionKey, current: Replacement[], draft: Replacement[] = []): Replacement[] {
  const kept = current.filter((x) => isTeacherWritten(x, draft));
  const added = DEFAULT_REPLACEMENTS[fn].filter((d) => !kept.some((k) => k.behavior.trim() === d.behavior));
  return [...added.slice(0, 5 - kept.length), ...kept];
}

export const strategyTitles = (ids: string[]) => ids.map((id) => getStrategy(id)?.title).filter((t): t is string => !!t);
