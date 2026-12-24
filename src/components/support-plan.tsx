import { SourceList } from "@/components/evidence";
import { DISABILITIES, type DisabilityKey } from "@/lib/constants";
import { pairTitle, supportPlan, type LayerGuide } from "@/lib/knowledge/comorbidity";
import { getStrategy } from "@/lib/knowledge/strategies";

function Layer({ step, title, guide, withSources }: { step: string; title: string; guide: LayerGuide; withSources: boolean }) {
  return (
    <div className="border-l-4 border-brand pl-3">
      <p className="font-semibold"><span className="chip mr-1">{step}</span>{title}</p>
      <p className="mt-1">{guide.summary}</p>
      <ul className="mt-1 list-disc pl-5">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      {guide.note && <p className="mt-1 text-sm text-muted">근거의 한계: {guide.note}</p>}
      {withSources && <SourceList ids={guide.sources} />}
    </div>
  );
}

function PlanBody({ primary, co, withSources, expandAll = false }: { primary: DisabilityKey; co?: readonly string[] | null; withSources: boolean; expandAll?: boolean }) {
  const plan = supportPlan(primary, co);
  // 주 장애가 든 쌍은 펼쳐 보이고, 나머지 쌍은 접어 둔다. 셋 이상이면 '무엇부터'를 정하는 복합 원칙을 맨 위에 둔다.
  const mine = plan.pairs.filter((p) => p.a === primary || p.b === primary);
  const others = plan.pairs.filter((p) => !mine.includes(p));
  const complex = plan.complex && <Layer step="먼저 읽기" title="여러 장애가 함께 있을 때: 무엇부터 할까" guide={plan.complex} withSources={withSources} />;
  return (
    <div className="mt-2 space-y-3">
      {complex}
      <Layer step="1 주 장애" title={`${DISABILITIES[plan.primary]} 지원`} guide={plan.primaryGuide} withSources={withSources} />
      {plan.secondary.map((s) => <Layer key={s.key} step="2 함께 있는 장애" title={`${DISABILITIES[s.key]}가 함께 있을 때 바꿀 점`} guide={s.guide} withSources={withSources} />)}
      {mine.map((p) => <Layer key={p.key} step="3 겹칠 때" title={pairTitle(p.a, p.b)} guide={p.guide} withSources={withSources} />)}
      {others.length > 0 && (
        <details open={expandAll}>
          <summary className="cursor-pointer">다른 장애끼리 겹칠 때의 지침 {others.length}개 더 보기</summary>
          <div className="mt-2 space-y-3">{others.map((p) => <Layer key={p.key} step="3 겹칠 때" title={pairTitle(p.a, p.b)} guide={p.guide} withSources={withSources} />)}</div>
        </details>
      )}
      {plan.prefer.length > 0 && <p className="text-sm"><strong>장애 조합상 먼저 고려할 전략</strong> (행동의 기능에 맞을 때) {plan.prefer.map((id) => getStrategy(id)?.title).filter(Boolean).join(", ")}</p>}
    </div>
  );
}

/**
 * 주장애·수반장애에 따른 네 겹 지원 계획. 화면에서는 접고 펼 수 있고, 인쇄할 때는 늘 펼쳐 둔다.
 * 수반장애가 없으면 주장애 지원만 보인다.
 */
export function SupportPlanView({ primary, co, withSources = false }: { primary: DisabilityKey; co?: readonly string[] | null; withSources?: boolean }) {
  const title = "장애 특성에 따른 지원 계획";
  return (
    <div className="mt-3 text-sm">
      <details className="print:hidden">
        <summary className="cursor-pointer font-semibold">{title}</summary>
        <PlanBody primary={primary} co={co} withSources={withSources} />
      </details>
      <div className="hidden print:block"><p className="font-semibold">{title}</p><PlanBody primary={primary} co={co} withSources={false} expandAll /></div>
    </div>
  );
}
