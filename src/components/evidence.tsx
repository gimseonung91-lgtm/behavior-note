import { SOURCES, type Source, type SourceId } from "@/lib/knowledge/sources";
import { getStrategy } from "@/lib/knowledge/strategies";

export function SourceList({ ids }: { ids: SourceId[] }) {
  return (
    <ul className="mt-2 space-y-1 text-sm text-muted">
      {ids.map((id) => {
        const s: Source = SOURCES[id];
        return <li key={id}>근거: {s.url ? <a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.citation}</a> : s.citation} <span className="whitespace-nowrap">({s.checked} 확인)</span></li>;
      })}
    </ul>
  );
}

export function StrategyItem({ id, withSources = true }: { id: string; withSources?: boolean }) {
  const s = getStrategy(id);
  if (!s) return null;
  return <div><p className="font-semibold">{s.title} <span className="chip ml-1">{s.kind}</span></p><p className="mt-1">{s.how}</p>{withSources && <>{s.note && <p className="mt-1 text-sm text-muted">{s.note}</p>}<SourceList ids={s.sources} /></>}</div>;
}

export const SafetyNotice = () => (
  <div role="note" className="alert">
    <strong>안전을 먼저 확인하세요.</strong> 다칠 위험이 있는 행동일 수 있습니다. 주변 사람과 위험한 물건을 떨어뜨리고, 관리자·보건교사·보호자와 상황을 공유하세요. 반복되면 행동중재 전문가에게 의뢰하고, 긴급하면 119에 연락하세요.
  </div>
);
export const HealthNotice = () => (
  <div role="note" className="notice"><strong>건강 상태를 먼저 확인하세요.</strong> 통증, 질병, 수면, 투약 변화가 있는지 보호자와 보건교사에게 확인하기 전에는 행동을 무시하는 방법을 쓰지 마세요.</div>
);
