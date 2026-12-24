import { FUNCTIONS, FUNCTION_KEYS } from "./constants";
import { getStrategy } from "./knowledge/strategies";
import type { MonthlyStats } from "./stats";

const top = (rows: { label: string; count: number }[]) => [...rows].sort((a, b) => b.count - a.count)[0];

/** 기록이 적을 때는 AI 글에도 서버가 이 문장을 반드시 붙인다. */
export const limitNote = (s: MonthlyStats) =>
  (s.records < 5 ? `기록이 ${s.records}건뿐이어서 경향으로 보기 어렵습니다.` : "기능은 관찰 기록에 근거한 가설입니다.")
  + (s.inferredRecords ? ` 이 가운데 ${s.inferredRecords}건은 교사가 적지 않아 AI가 추론한 A·B·C를 아직 확인하지 않은 기록입니다.` : "");

/** 대체행동 문장도 AI 가 아니라 서버가 쓴다. 효과로 단정하지 않는다. */
export function replacementNote(s: MonthlyStats): string {
  const { records, uses, incidents } = s.replacement;
  if (!records) return "";
  const prev = s.prevReplacement;
  const before = prev.records ? ` 지난달에는 ${prev.records}건에서 대체행동 ${prev.uses}회, 문제행동 ${prev.incidents}회였습니다.` : "";
  const few = records < 5 ? `확인한 기록이 ${records}건뿐이어서 경향으로 보기 어렵습니다. ` : "";
  return `대체행동을 썼는지 확인한 기록 ${records}건에서 대체행동은 ${uses}회, 문제행동은 ${incidents}회였습니다.${before} ${few}문제행동이 없던 때에 쓴 대체행동은 들어 있지 않으므로 중재 효과로 단정하지 않습니다.`;
}

/** 다음 달 지원 방향은 검증된 전략 목록의 문구로만 만든다. AI 도 ID 만 고른다. */
export function nextSteps(s: MonthlyStats, picked = s.topStrategies): string {
  // 건강 단서가 있는 달에는 건강 확인을 먼저 두고, 반응하지 않는 절차가 든 DRA 를 뺀다.
  const ids = s.healthRecords ? ["health", ...picked.filter((id) => id !== "health" && id !== "dra")] : picked;
  const lines = ids.slice(0, 4).flatMap((id) => getStrategy(id) ?? []).map((s) => `- ${s.title}: ${s.how}`);
  return [...(lines.length ? lines : ["- 기록을 더 모아 지원 전략을 정합니다."]), s.replacement.records ? "- 대체행동을 사용한 횟수를 계속 기록합니다." : "- 대체행동을 사용한 횟수도 함께 기록합니다."].join("\n");
}

/** AI 를 쓸 수 없을 때도 보고서를 만들 수 있게 통계만으로 문장을 구성한다. */
export function templateNarrative(month: string, s: MonthlyStats): string {
  const label = `${Number(month.slice(5))}월`;
  if (!s.records) return `${label}에는 저장된 행동 기록이 없습니다. 기록이 없다는 것이 행동이 없었다는 뜻은 아니므로 관찰 상황을 함께 확인합니다.`;
  const diff = s.incidents - s.prevIncidents;
  const change = !s.prevIncidents
    ? "지난달 기록이 없어 증감을 비교하지 않습니다."
    : diff === 0 ? "지난달과 같은 횟수입니다." : `지난달 ${s.prevIncidents}회보다 ${Math.abs(diff)}회 ${diff > 0 ? "늘었습니다" : "줄었습니다"}.`;
  const fn = [...FUNCTION_KEYS].sort((a, b) => s.recordsByFunction[b] - s.recordsByFunction[a])[0];
  const fnText = fn === "unclear"
    ? `기능을 판단하기 어려운 기록이 ${s.recordsByFunction.unclear}건으로 가장 많습니다. 앞뒤 상황을 더 자세히 기록합니다.`
    : `${s.records}건 가운데 ${s.recordsByFunction[fn]}건에서 '${FUNCTIONS[fn].label}' 기능으로 추정했습니다.`;
  return [
    `[이달의 요약]\n${label}에는 ${s.activeDays}일 동안 ${s.records}건의 기록에서 행동이 모두 ${s.incidents}회 관찰되었습니다. ${change}`,
    `[행동의 기능과 발생 상황]\n${fnText} 횟수는 시간대로는 ${top(s.byTime).label}, 장소로는 ${s.byPlace[0].label}에 많았습니다. ${limitNote(s)}`,
    ...(replacementNote(s) ? [`[대체행동 사용]\n${replacementNote(s)}`] : []),
    `[다음 달 지원 방향]\n${nextSteps(s)}`,
  ].join("\n\n");
}
