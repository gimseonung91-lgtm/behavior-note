import { strategyTitles } from "./analysis";
import { FUNCTIONS, FUNCTION_KEYS } from "./constants";
import type { MonthlyStats } from "./stats";

const top = (rows: { label: string; count: number }[]) => [...rows].sort((a, b) => b.count - a.count)[0];

/** AI 를 쓸 수 없을 때도 보고서를 만들 수 있게 통계만으로 문장을 구성한다. */
export function templateNarrative(month: string, s: MonthlyStats): string {
  const label = `${Number(month.slice(5))}월`;
  if (!s.records) return `${label}에는 저장된 행동 기록이 없습니다. 기록이 없다는 것이 행동이 없었다는 뜻은 아니므로 관찰 상황을 함께 확인합니다.`;
  const diff = s.incidents - s.prevIncidents;
  const change = !s.prevIncidents
    ? "지난달 기록이 없어 증감을 비교하지 않습니다."
    : diff === 0 ? "지난달과 같은 횟수입니다." : `지난달 ${s.prevIncidents}회보다 ${Math.abs(diff)}회 ${diff > 0 ? "늘었습니다" : "줄었습니다"}.`;
  const fn = [...FUNCTION_KEYS].sort((a, b) => s.byFunction[b] - s.byFunction[a])[0];
  const strategies = strategyTitles(s.topStrategies);
  return [
    `[이달의 요약]\n${label}에는 ${s.activeDays}일 동안 ${s.records}건의 기록에서 행동이 모두 ${s.incidents}회 관찰되었습니다. ${change}`,
    `[행동의 기능과 발생 상황]\n가장 많이 추정된 기능은 '${FUNCTIONS[fn].label}'(${s.byFunction[fn]}회)입니다. 시간대는 ${top(s.byTime).label}, 장소는 ${s.byPlace[0].label}에서 가장 많았습니다. 기능은 관찰 기록에 근거한 가설입니다.`,
    `[다음 달 지원 방향]\n${strategies.length ? `이번 달 기록에서 선택한 전략(${strategies.join(", ")})을 이어 가며 효과를 확인합니다.` : "기록을 더 모아 지원 전략을 정합니다."} 대체행동을 사용한 횟수도 함께 기록합니다.`,
  ].join("\n\n");
}
