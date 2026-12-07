import type { FunctionKey } from "./constants";
import { getStrategy, strategiesFor } from "./knowledge/strategies";
import type { AiDraft } from "./schemas";

const SAFETY = /자해|머리를?\s*(?:박|때|부딪)|물어뜯|깨물|피가|출혈|때리|때렸|발로\s*[차찼]|던지|던졌|목을?\s*조|뛰어내|이탈|칼|가위|죽고\s*싶/;

/** 다칠 위험이 있는 사건인지 규칙으로 확인한다. AI 판단에만 맡기지 않는다. */
export const needsSafetyNotice = (r: { behavior: string; raw_text?: string; intensity: number }) =>
  r.intensity >= 3 || SAFETY.test(`${r.behavior} ${r.raw_text ?? ""}`);

/**
 * AI 초안을 그대로 믿지 않고 서버 규칙으로 다듬는다.
 * - 목록에 없거나 기능에 맞지 않는 전략 ID 제거
 * - 확정 기록이 3건 미만이면 확신 수준을 '보통'까지만 허용
 * - A 나 C 가 비어 있으면 확신 수준을 '낮음'으로
 */
export function refineDraft(draft: AiDraft, priorRecords: number): AiDraft {
  const allowed = strategiesFor(draft.function) as string[];
  const picked = [...new Set(draft.strategy_ids)].filter((id) => allowed.includes(id));
  let confidence = draft.confidence;
  if (confidence === "high" && priorRecords < 3) confidence = "medium";
  if (!draft.antecedent.trim() || !draft.consequence.trim() || draft.function === "unclear") confidence = "low";
  return { ...draft, confidence, strategy_ids: (picked.length ? picked : allowed).slice(0, 4) };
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

export const strategyTitles = (ids: string[]) => ids.map((id) => getStrategy(id)?.title).filter((t): t is string => !!t);
