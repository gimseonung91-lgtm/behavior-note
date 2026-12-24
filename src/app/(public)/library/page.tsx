import type { Metadata } from "next";
import { SourceList, StrategyItem } from "@/components/evidence";
import { PageTitle } from "@/components/ui";
import { strategyTitles } from "@/lib/analysis";
import { DISABILITIES, DISABILITY_KEYS, FUNCTIONS, FUNCTION_KEYS, type DisabilityKey } from "@/lib/constants";
import { COMPLEX_GUIDE, PAIR_GUIDES, pairTitle, SECONDARY_ADJUSTMENTS } from "@/lib/knowledge/comorbidity";
import { NEED_KEYS, NEEDS } from "@/lib/knowledge/needs";
import { SOURCES, type Source } from "@/lib/knowledge/sources";
import { DISABILITY_GUIDES, strategiesFor } from "@/lib/knowledge/strategies";

export const metadata: Metadata = { title: "중재 자료실" };

export default function Library() {
  return (
    <>
      <PageTitle title="중재 자료실">앱이 추천하는 지원 전략은 모두 이 목록에 있습니다. AI는 이 목록에서만 전략을 고르고, 문헌은 쓰지 않습니다.</PageTitle>
      <section aria-labelledby="by-disability">
        <h2 id="by-disability" className="mb-3 text-xl font-bold">장애영역별 지원</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {DISABILITY_KEYS.map((k) => {
            const g = DISABILITY_GUIDES[k];
            return (
              <article key={k} className="sheet">
                <h3 className="text-lg font-bold text-brand">{DISABILITIES[k]}</h3>
                <p className="mt-1 font-semibold">{g.summary}</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>
                {g.note && <p className="mt-2 text-sm text-muted">{g.note}</p>}
                <SourceList ids={g.sources} />
              </article>
            );
          })}
        </div>
      </section>
      <section aria-labelledby="co-occurring" className="mt-10">
        <h2 id="co-occurring" className="mb-1 text-xl font-bold">장애가 함께 있을 때</h2>
        <p className="mb-3 text-muted">학생 정보에 주 장애와 수반 장애를 적으면 네 겹으로 지원 계획을 만듭니다. ① 주 장애의 지원 전체 → ② 수반 장애마다 그 지원을 바꾸는 조정점 → ③ 함께 있는 장애 쌍마다의 지침 → ④ 셋 이상이면 복합 지원 원칙. 네 장애가 모두 있으면 여섯 쌍의 지침과 복합 원칙이 모두 더해집니다. 장애가 함께 있는 학생을 직접 다룬 학교 중재 연구는 적어, 지침마다 근거의 한계를 함께 적었습니다.</p>
        <details className="sheet mb-3">
          <summary className="cursor-pointer text-lg font-bold">② 수반 장애일 때의 조정점</summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {DISABILITY_KEYS.map((k) => (
              <div key={k}>
                <h3 className="font-bold text-brand">{DISABILITIES[k]} 동반</h3>
                <p className="mt-1">{SECONDARY_ADJUSTMENTS[k].summary}</p>
                <ul className="mt-1 list-disc pl-5">{SECONDARY_ADJUSTMENTS[k].tips.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            ))}
          </div>
        </details>
        {Object.entries(PAIR_GUIDES).map(([key, g]) => {
          const [a, b] = key.split("+") as [DisabilityKey, DisabilityKey];
          return (
            <details key={key} className="sheet mb-3">
              <summary className="cursor-pointer text-lg font-bold">③ {pairTitle(a, b)}</summary>
              <div className="mt-3 space-y-2">
                <p className="font-semibold">{g.summary}</p>
                <ul className="list-disc space-y-1 pl-5">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>
                <p className="text-sm"><strong>먼저 고려할 전략</strong> {strategyTitles(g.prefer).join(", ")}</p>
                {g.note && <p className="text-sm text-muted">{g.note}</p>}
                <SourceList ids={g.sources} />
              </div>
            </details>
          );
        })}
        <details className="sheet mb-3">
          <summary className="cursor-pointer text-lg font-bold">④ 장애가 셋 이상 함께 있을 때</summary>
          <div className="mt-3 space-y-2">
            <p className="font-semibold">{COMPLEX_GUIDE.summary}</p>
            <ul className="list-disc space-y-1 pl-5">{COMPLEX_GUIDE.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            {COMPLEX_GUIDE.note && <p className="text-sm text-muted">{COMPLEX_GUIDE.note}</p>}
            <SourceList ids={COMPLEX_GUIDE.sources} />
          </div>
        </details>
      </section>
      <section aria-labelledby="by-function" className="mt-10">
        <h2 id="by-function" className="mb-3 text-xl font-bold">행동의 기능별 전략</h2>
        {FUNCTION_KEYS.map((k) => (
          <details key={k} className="sheet mb-3">
            <summary className="cursor-pointer text-lg font-bold">{FUNCTIONS[k].label} <span className="text-base font-normal text-muted">{FUNCTIONS[k].hint}</span></summary>
            <div className="mt-4 space-y-5">{strategiesFor(k).map((id) => <StrategyItem key={id} id={id} />)}</div>
          </details>
        ))}
      </section>
      <section aria-labelledby="by-need" className="mt-10">
        <h2 id="by-need" className="mb-1 text-xl font-bold">학생의 욕구별 지도 (수업코칭)</h2>
        <p className="mb-3 text-muted">글래서의 다섯 기본 욕구를 바탕으로 한 욕구코칭 관점입니다. 누구나 다섯 욕구를 모두 갖고 강도만 다르며, 같은 욕구가 긍정·부정 방향의 행동으로 나타납니다. 교사 관찰로 정리한 참고 관점이며 행동의 기능 가설을 대신하지 않습니다.</p>
        {NEED_KEYS.map((k) => {
          const n = NEEDS[k];
          return (
            <details key={k} className="sheet mb-3">
              <summary className="cursor-pointer text-lg font-bold">{n.label}</summary>
              <div className="mt-3 space-y-2">
                <p><strong>채워질 때</strong> {n.strengths}</p>
                <p><strong>채워지지 않을 때</strong> {n.unmet}</p>
                <ul className="list-disc space-y-1 pl-5">{n.approach.map((t) => <li key={t}>{t}</li>)}</ul>
                <p><strong>칭찬·격려</strong> {n.praise}</p>
                <p><strong>조심할 점</strong> {n.caution}</p>
                <SourceList ids={n.sources} />
              </div>
            </details>
          );
        })}
      </section>
      <section aria-labelledby="sources" className="sheet mt-10">
        <h2 id="sources" className="text-xl font-bold">참고 자료</h2>
        <ul className="mt-3 space-y-4">
          {Object.entries(SOURCES).map(([id, s]: [string, Source]) => (
            <li key={id}><p>{s.url ? <a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.citation}</a> : s.citation} <span className="chip">{s.checked} 확인</span></p><p className="mt-1 text-muted">{s.finding}</p></li>
          ))}
        </ul>
      </section>
    </>
  );
}
