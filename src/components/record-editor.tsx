"use client";
import { useState } from "react";
import { HealthNotice, SafetyNotice, StrategyItem } from "@/components/evidence";
import { Area, ErrorBox, PrivacyNotice, Select } from "@/components/ui";
import { hasHealthClue, isTeacherWritten, needsSafetyNotice, preferOrder, replacementsFor, suggestStrategies, withInferenceNote } from "@/lib/analysis";
import { api, messageOf } from "@/lib/client";
import { CONFIDENCES, FUNCTIONS, INFERABLE, INFERRED_NOTE, INTENSITIES, type FunctionKey, type InferableKey } from "@/lib/constants";
import type { EditorValue } from "@/lib/editor";
import { supportPlan } from "@/lib/knowledge/comorbidity";
import { NEEDS, needGuidanceLabel, needProfile, templateNeedGuidance } from "@/lib/knowledge/needs";
import { strategiesFor } from "@/lib/knowledge/strategies";
import { localInputToIso } from "@/lib/time";
import type { AiDraft, NeedGuidance } from "@/lib/schemas";
import type { Student } from "@/lib/types";

/** B 를 추론했을 때 그에 맞춰 정한 횟수·강도에 붙는 확인 요청 */
export const GuessedCountsNote = () => (
  <p role="status" className="mt-1 rounded-md border border-dashed border-line bg-brand-soft px-3 py-2 text-sm">횟수와 강도는 추론한 B 행동에 맞춰 정한 값입니다. 실제와 맞는지 확인해 주세요.</p>
);

/** AI 가 추론해 채운 칸 아래에 붙는 확인 요청 */
export function InferredNote({ field, onConfirm }: { field: InferableKey; onConfirm?: () => void }) {
  return (
    <p role="status" className="mt-1 flex flex-wrap items-center gap-x-2 rounded-md border border-dashed border-line bg-brand-soft px-3 py-2 text-sm">
      <span><strong>{INFERABLE[field].question}</strong> {INFERRED_NOTE}</span>
      {onConfirm && <button type="button" className="min-h-9 cursor-pointer text-brand underline" onClick={onConfirm}>네, 맞아요</button>}
    </p>
  );
}

type Rec = EditorValue["record"];
type Ana = EditorValue["analysis"];

/** 바뀌면 다시 분석을 권하는 칸 */
const ANALYZED: (keyof Rec)[] = ["student_id", "raw_text", "setting_event", "antecedent", "behavior", "consequence", "place", "frequency", "duration_min", "intensity"];
/** 바뀌면 앞서 받은 전략 조언이 더는 맞지 않는 칸 */
const ADVISED: (keyof Rec)[] = ["student_id", "setting_event", "antecedent", "behavior", "consequence"];

export function RecordEditor({ initial, students, id, onSaved, onCancel }: { initial: EditorValue; students: Student[]; id?: string; onSaved: (id: string) => void; onCancel: () => void }) {
  const [rec, setRec] = useState(initial.record);
  const [ana, setAna] = useState(initial.analysis);
  const [kept, setKept] = useState(false); // 기능을 바꿀 때 교사가 적은 대체행동을 남겼는지
  const [analysisStale, setAnalysisStale] = useState(false);
  const [adviceStale, setAdviceStale] = useState(false);
  const [guideEdited, setGuideEdited] = useState(!!initial.analysis.need_guidance?.edited); // 교사가 욕구 반영 지도 문장을 직접 고쳤는지(저장된 기록이면 그 값부터)
  const [guideFnChanged, setGuideFnChanged] = useState(false); // 교사가 고친 지도를 남긴 채 기능을 바꿨는지
  const [countsChecked, setCountsChecked] = useState(false); // B 추론에 딸린 횟수·강도를 교사가 직접 고쳤는지
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** 교사가 추론된 칸을 확인했다. 직접 고친 칸도 확인한 것으로 본다. */
  const confirm = (k: keyof Rec) => setAna((p) => {
    if (!p.inferred_fields.includes(k as InferableKey)) return p;
    const inferred_fields = p.inferred_fields.filter((x) => x !== k);
    // 근거 끝의 "추론에 기댄 가설" 꼬리표도 남은 추론 칸에 맞게 고친다.
    return { ...p, inferred_fields, rationale: withInferenceNote(p.rationale, inferred_fields) };
  });
  const r = <K extends keyof Rec>(k: K) => (v: Rec[K]) => {
    setRec((p) => ({ ...p, [k]: v }));
    confirm(k);
    if (k === "frequency" || k === "intensity") setCountsChecked(true);
    // 다른 학생의 기록이 되면 앞 학생의 욕구로 만든 지도는 맞지 않는다. 교사가 고친 문장이라도 비운다.
    if (k === "student_id") { setAna((p) => ({ ...p, need_guidance: null })); setGuideEdited(false); setGuideFnChanged(false); }
    if (ANALYZED.includes(k)) setAnalysisStale(true);
    if (ADVISED.includes(k)) setAdviceStale(true);
  };
  const a = <K extends keyof Ana>(k: K) => (v: Ana[K]) => setAna((p) => ({ ...p, [k]: v }));
  const guessed = (k: InferableKey) => ana.inferred_fields.includes(k) && <InferredNote field={k} onConfirm={() => confirm(k)} />;
  const student = students.find((s) => s.id === rec.student_id);
  const profile = needProfile(student?.needs_answers);
  /** 학생의 주장애·수반장애 조합상 먼저 고려할 전략. 기능에 맞는 것만 앞으로 온다. */
  const prefer = student ? supportPlan(student.disability, student.co_disabilities).prefer as string[] : [];
  const hasProfile = !!profile?.top.length;
  /** B 를 추론했으면 그에 맞춰 정한 횟수·강도도 확인을 받는다. 교사가 둘 중 하나를 고치면 거둔다. */
  const fromGuessedB = ana.inferred_fields.includes("behavior") && !countsChecked && <GuessedCountsNote />;

  const healthClue = hasHealthClue(rec);
  const written = (x: Ana["replacement_behaviors"][number]) => isTeacherWritten(x, initial.analysis.ai_draft?.replacement_behaviors);

  /**
   * 기능을 바꾸면 대체행동과 전략을 새 기능에 맞추고, 앞선 기능에 대한 확신 수준과 AI 근거는 비운다.
   * 욕구 반영 지도도 새 기능에 맞춘 기본 안내로 바꾼다. 앞선 기능에 맞춰 쓴 문장이 남지 않게 한다.
   * 다만 교사가 직접 고친 지도 문장은 덮어쓰지 않고, 새 기능에 맞는지 확인하라고 알린다.
   */
  const changeFunction = (fn: FunctionKey) => {
    setKept(ana.replacement_behaviors.some(written));
    // 판단 보류에는 욕구 지도를 두지 않는다. 그 밖에는 교사가 고친 문장을 지키고, 없으면 새 기능에 맞춘 기본 안내를 만든다.
    const keepGuide = fn !== "unclear" && guideEdited && !!ana.need_guidance;
    const guide = profile?.top.length && !keepGuide ? templateNeedGuidance(profile, fn, healthClue) : "";
    setGuideFnChanged(keepGuide);
    if (!keepGuide) setGuideEdited(false);
    setAna((p) => ({
      ...p,
      function: fn,
      confidence: "low",
      rationale: p.rationale === p.ai_draft?.rationale ? "" : p.rationale,
      strategy_ids: suggestStrategies(fn, [], healthClue, prefer),
      strategy_recommendations: [],
      replacement_behaviors: replacementsFor(fn, p.replacement_behaviors, initial.analysis.ai_draft?.replacement_behaviors),
      need_guidance: keepGuide ? p.need_guidance : guide && profile ? { needs: profile.top, guidance: guide, personalized: false, edited: false } : null,
    }));
    setAnalysisStale(true);
  };
  const alts = ana.replacement_behaviors;
  const setAlts = a("replacement_behaviors");
  const setAlt = (i: number, patch: Partial<Ana["replacement_behaviors"][number]>) => setAlts(alts.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const reanalyze = async () => {
    // 확인받지 않은 추론은 교사가 적은 내용이 아니므로 빼고 보내 AI 가 다시 추론하게 한다. 길이 검사도 보내는 글로 한다.
    const unsure = (k: InferableKey) => ana.inferred_fields.includes(k);
    const sent = <T,>(k: InferableKey, v: T, empty: T) => (unsure(k) ? empty : v);
    const text = [rec.raw_text, ...(["setting_event", "antecedent", "behavior", "consequence"] as const).filter((k) => !unsure(k)).map((k) => rec[k])].filter((x) => x.trim()).join("\n").slice(0, 1000);
    if (text.trim().length < 10) {
      setError(ana.inferred_fields.length
        ? "직접 적은 내용이 부족합니다. 추론한 칸을 확인('네, 맞아요')하거나 고친 뒤, 또는 상황을 더 적은 뒤 다시 분석해 주세요."
        : "분석할 내용이 부족합니다. 배경사건이나 ABC 내용을 먼저 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { draft, need_guidance } = await api<{ draft: AiDraft; need_guidance: NeedGuidance | null }>("/api/analyze", {
        method: "POST",
        body: {
          student_id: rec.student_id,
          text,
          context: {
            setting_event: sent("setting_event", rec.setting_event, ""),
            antecedent: sent("antecedent", rec.antecedent, ""),
            behavior: sent("behavior", rec.behavior, ""),
            consequence: sent("consequence", rec.consequence, ""),
            place: sent("place", rec.place, ""),
            // B 를 추론해 확인하지 않았으면 그에 맞춰 정한 횟수·강도도 교사 값이 아니므로 보내지 않는다.
            ...(unsure("behavior") && !countsChecked ? {} : { frequency: rec.frequency, intensity: rec.intensity }),
            duration_min: sent("duration_min", rec.duration_min, null),
            strategy_ids: ana.strategy_ids,
          },
        },
      });
      const teacherWritten = ana.replacement_behaviors.filter(written);
      setKept(teacherWritten.length > 0);
      setRec((p) => ({
        ...p,
        place: draft.place || (unsure("place") ? "" : p.place),
        setting_event: draft.setting_event || (unsure("setting_event") ? "" : p.setting_event),
        antecedent: draft.antecedent,
        behavior: draft.behavior,
        consequence: draft.consequence,
        frequency: draft.frequency,
        duration_min: draft.duration_min,
        intensity: draft.intensity,
      }));
      setAna((p) => {
        const generated = draft.replacement_behaviors.map((x) => ({
          ...x,
          used: p.replacement_behaviors.find((old) => old.behavior.trim() === x.behavior.trim())?.used ?? null,
        }));
        const additional = teacherWritten.filter((x) => !generated.some((g) => g.behavior.trim() === x.behavior.trim()));
        return {
          ...p,
          source: "ai",
          ai_draft: draft,
          function: draft.function,
          confidence: draft.confidence,
          rationale: draft.rationale,
          replacement_behaviors: [...generated, ...additional].slice(0, 5),
          strategy_ids: draft.strategy_ids,
          strategy_recommendations: draft.strategy_guidance.map((x) => ({ ...x, personalized: x.personalized ?? false })),
          needs_check: draft.needs_check,
          inferred_fields: draft.inferred_fields,
          need_guidance,
        };
      });
      setAnalysisStale(false);
      setAdviceStale(false);
      setGuideEdited(false);
      setGuideFnChanged(false);
      setCountsChecked(false);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const strategy_recommendations = adviceStale ? [] : ana.strategy_recommendations.filter((x) => ana.strategy_ids.includes(x.strategy_id));
      // 기록 내용이 바뀌었어도 교사가 직접 고친 지도 문장은 저장한다. 손대지 않은 AI 문장만 버린다.
      const need_guidance = !ana.need_guidance?.guidance.trim() || (adviceStale && !guideEdited) ? null : { ...ana.need_guidance, edited: guideEdited || ana.need_guidance.edited };
      const body = { record: { ...rec, occurred_at: localInputToIso(rec.occurred_at) }, analysis: { ...ana, strategy_recommendations, need_guidance } };
      const res = await api<{ id: string }>(id ? `/api/records/${id}` : "/api/records", { method: id ? "PUT" : "POST", body });
      onSaved(res.id);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  /** 다시 분석하지 않고 저장하면 사라지는 것. 교사가 고친 지도 문장은 남으므로 넣지 않는다. */
  const losing = [...(ana.strategy_recommendations.length ? ["전략 조언"] : []), ...(ana.need_guidance && !guideEdited ? ["욕구 반영 지도"] : [])];
  const lost = losing.length ? `${losing.join("과 ")}${losing.at(-1) === "전략 조언" ? "은" : "는"}` : "";

  return (
    <form onSubmit={save}>
      {/* 분석하거나 저장하는 동안 고친 내용이 결과에 덮이지 않게 잠근다. */}
      <fieldset disabled={busy} className="min-w-0 space-y-5">
      {analysisStale && <p role="status" className="notice">기록 내용이나 선택 전략이 바뀌었습니다. 다시 분석하면 현재 내용에 맞춘 가설과 전략 조언을 받을 수 있습니다.{adviceStale && lost && ` 다시 분석하지 않으면 이전 ${lost} 저장되지 않습니다.`}</p>}
      {ana.inferred_fields.length > 0 && <div role="status" className="notice"><strong>적지 않은 내용을 AI가 추론해 채웠습니다.</strong> {ana.inferred_fields.map((k) => INFERABLE[k].label).join(", ")} 칸 아래에서 실제와 맞는지 확인하거나 고쳐 주세요. 확인하지 않고 저장하면 기록에 &lsquo;추론·확인 전&rsquo;으로 표시됩니다.</div>}
      {ana.needs_check.length > 0 && <div className="notice"><strong>저장하기 전에 확인해 보세요</strong><ul className="mt-1 list-disc pl-5">{ana.needs_check.map((q) => <li key={q}>{q}</li>)}</ul></div>}
      {needsSafetyNotice(rec) && <SafetyNotice />}
      {(healthClue || ana.function === "physical") && <HealthNotice />}

      <section className="sheet space-y-4" aria-labelledby="abc-h">
        <h2 id="abc-h" className="text-xl font-bold">ABC 관찰 기록</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="학생" value={rec.student_id} options={Object.fromEntries(students.map((s) => [s.id, s.alias]))} onChange={r("student_id")} />
          <label className="block"><span className="label">발생 일시 *</span><input className="field" type="datetime-local" required value={rec.occurred_at} onChange={(e) => r("occurred_at")(e.target.value)} /></label>
          <div><label className="block"><span className="label">장소</span><input className="field" maxLength={40} value={rec.place} onChange={(e) => r("place")(e.target.value)} placeholder="예: 교실" /></label>{guessed("place")}</div>
        </div>
        <div><Area label="배경사건" rows={2} value={rec.setting_event} onChange={r("setting_event")} hint="수면, 건강, 일과 변화처럼 행동에 영향을 줄 수 있는 앞선 일" />{guessed("setting_event")}</div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div><Area tone="text-ante" required label="A 선행사건" rows={4} value={rec.antecedent} onChange={r("antecedent")} hint="행동 직전에 일어난 일" />{guessed("antecedent")}</div>
          <div><Area tone="text-beh" required label="B 행동" rows={4} value={rec.behavior} onChange={r("behavior")} hint="눈에 보이고 셀 수 있는 말로" />{guessed("behavior")}</div>
          <div><Area tone="text-cons" required label="C 후속결과" rows={4} value={rec.consequence} onChange={r("consequence")} hint="행동 직후의 반응과 결과" />{guessed("consequence")}</div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <label className="block"><span className="label">횟수</span><input className="field" type="number" min={1} max={200} required value={rec.frequency || ""} onChange={(e) => r("frequency")(Number(e.target.value))} /></label>
          <div><label className="block"><span className="label">지속 시간(분)</span><input className="field" type="number" min={0} max={600} step="any" value={rec.duration_min ?? ""} onChange={(e) => r("duration_min")(e.target.value === "" ? null : Number(e.target.value))} /></label>{guessed("duration_min")}</div>
          <Select label="강도" value={String(rec.intensity)} options={INTENSITIES as Record<string, string>} onChange={(v) => r("intensity")(Number(v))} />
        </div>
        {fromGuessedB}
      </section>

      <section className="sheet space-y-4" aria-labelledby="ana-h">
        <div>
          <h2 id="ana-h" className="text-xl font-bold">행동의 기능 가설</h2>
          <p className="text-muted">{ana.ai_draft ? "AI가 만든 초안입니다. 관찰한 내용과 맞는지 살펴보고 고쳐 주세요." : "관찰한 내용을 바탕으로 직접 고르세요. 기능을 고르면 알맞은 전략이 나타납니다."}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Select label="추정되는 기능" value={ana.function} options={FUNCTIONS} onChange={changeFunction} /><p className="mt-1 text-sm text-muted">{FUNCTIONS[ana.function].hint}</p></div>
          <Select label="확신 수준" value={ana.confidence} options={ana.function === "unclear" ? { low: CONFIDENCES.low } : CONFIDENCES} onChange={a("confidence")} />
        </div>
        <Area label="그렇게 본 근거" max={1000} value={ana.rationale} onChange={a("rationale")} />

        <fieldset className="space-y-3">
          <legend className="label">대체행동</legend>
          <p className="text-sm text-muted">이미 가르치고 있는 행동이라면, 이 상황이 시작되어 끝날 때까지 학생이 <strong>스스로</strong> 쓴 횟수도 적어 주세요. 쓰지 않았으면 0, 보지 못했으면 비워 둡니다.</p>
          {kept && alts.some(written) && <p role="status" className="notice">직접 쓰거나 횟수를 적은 대체행동은 지우지 않고 남겨 두었습니다. 바꾼 기능과 맞는지 확인해 주세요.</p>}
          {alts.map((x, i) => (
            <div key={i} className="grid gap-2 border-l-4 border-brand pl-3 sm:grid-cols-2">
              <label className="block"><span className="text-sm text-muted">가르칠 행동</span><textarea className="field" rows={3} maxLength={200} required value={x.behavior} onChange={(e) => setAlt(i, { behavior: e.target.value })} /></label>
              <label className="block"><span className="text-sm text-muted">가르치는 방법</span><textarea className="field" rows={3} maxLength={400} value={x.how} onChange={(e) => setAlt(i, { how: e.target.value })} /></label>
              <label className="block"><span className="text-sm text-muted">이 상황에서 스스로 쓴 횟수(선택)</span><input className="field" type="number" min={0} max={200} value={x.used ?? ""} onChange={(e) => setAlt(i, { used: e.target.value === "" ? null : Number(e.target.value) })} /></label>
              <button type="button" className="min-h-9 cursor-pointer justify-self-start text-sm text-beh underline" onClick={() => setAlts(alts.filter((_, j) => j !== i))}>이 대체행동 빼기</button>
            </div>
          ))}
          {alts.length < 5 && <button type="button" className="btn" onClick={() => setAlts([...alts, { behavior: "", how: "" }])}>대체행동 추가</button>}
        </fieldset>

        <fieldset>
          <legend className="label">사용할 전략</legend>
          <p className="mb-2 text-sm text-muted">추천 외 전략을 선택하면 다시 분석할 때 각 전략의 상황별 적용 조언을 받을 수 있습니다. 한 기록에 최대 10개까지 선택할 수 있습니다.</p>
          <div className="divide-y divide-line">
            {[...new Set<string>([...preferOrder(ana.function, prefer), ...ana.strategy_ids])].map((s) => {
              const selected = ana.strategy_ids.includes(s);
              const recommendation = ana.strategy_recommendations.find((x) => x.strategy_id === s);
              return <label key={s} className="flex cursor-pointer gap-3 py-3">
                <input type="checkbox" className="mt-1 size-5 shrink-0 accent-brand" checked={selected} disabled={!selected && ana.strategy_ids.length >= 10} onChange={(e) => { a("strategy_ids")(e.target.checked ? [...ana.strategy_ids, s] : ana.strategy_ids.filter((x) => x !== s)); setAnalysisStale(true); }} />
                <div className="min-w-0 flex-1">{prefer.includes(s) && (strategiesFor(ana.function) as string[]).includes(s) && <span className="chip mb-1 inline-block">장애 조합상 먼저 고려</span>}<StrategyItem id={s} withSources={false} />
                  {!adviceStale && selected && recommendation && <p className="mt-2 rounded-md bg-brand-soft p-3 text-sm"><strong>{recommendation.personalized ? "이 상황에서의 적용" : "기본 전략 안내 · 현재 상황에 맞는지 확인"}</strong><br />{recommendation.recommendation}</p>}
                </div>
              </label>;
            })}
          </div>
        </fieldset>
        <section className="space-y-2" aria-labelledby="need-h">
          <h3 id="need-h" className="label">학생의 욕구를 반영한 지도</h3>
          {ana.need_guidance ? (
            <div className="rounded-md bg-brand-soft p-3">
              <p className="text-sm"><strong>{ana.need_guidance.needs.map((k) => NEEDS[k].label).join("·")}</strong> · {needGuidanceLabel(ana.need_guidance, guideEdited)}</p>
              {adviceStale && !guideEdited && <p role="status" className="mt-1 text-sm font-semibold">기록 내용이 바뀌었습니다. 다시 분석하지 않으면 이 지도는 저장되지 않습니다. 직접 고친 지도는 그대로 저장됩니다.</p>}
              {guideFnChanged && <p role="status" className="mt-1 text-sm font-semibold">기능이 바뀌었습니다. 직접 고친 지도 문장은 그대로 두었으니 새 기능에 맞는지 확인해 주세요.</p>}
              <textarea aria-label="욕구를 반영한 지도 내용" className="field mt-2" rows={5} maxLength={1000} value={ana.need_guidance.guidance} onChange={(e) => { setGuideEdited(true); a("need_guidance")({ ...ana.need_guidance!, guidance: e.target.value }); }} />
              <p className="mt-1 text-sm text-muted">욕구는 교사 관찰로 정리한 참고 관점입니다. 행동의 기능 가설을 대신하지 않습니다.</p>
            </div>
          ) : (
            <p className="text-sm text-muted">{hasProfile
              ? ana.function === "unclear" ? "기능 판단을 보류한 기록에는 욕구 반영 지도를 만들지 않습니다. 기능을 고르거나 다시 분석하면 나옵니다." : "AI로 분석하면 이 학생의 욕구와 이번 수업 상황을 함께 반영한 지도 방법이 나옵니다."
              : profile ? "이 학생은 욕구 관찰에서 가장 높은 욕구가 정해지지 않아 욕구 반영 지도를 만들지 않습니다."
              : "학생 정보에서 욕구 관찰 문항에 모두 답하면, 분석할 때 학생의 욕구를 반영한 지도 방법도 함께 받을 수 있습니다."}</p>
          )}
        </section>
        <Area label="교사 메모" max={1000} value={ana.teacher_note} onChange={a("teacher_note")} hint="AI 초안을 고친 이유나 다음에 확인할 점" />
      </section>
      {id && (
        <section className="sheet space-y-3" aria-labelledby="raw-h">
          <h2 id="raw-h" className="text-xl font-bold">함께 저장된 원문</h2>
          <Area label="처음 적은 글" max={1000} value={rec.raw_text} onChange={r("raw_text")} hint="이름 같은 개인정보가 들어갔다면 고치거나 비워 주세요." />
          {initial.analysis.ai_draft && <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-brand" checked={!ana.ai_draft} onChange={(e) => a("ai_draft")(e.target.checked ? null : initial.analysis.ai_draft)} /><span>비교용으로 남긴 AI 초안도 지우기</span></label>}
        </section>
      )}
      <PrivacyNotice />
      <p className="text-sm text-muted">배경사건, 수정한 ABC, 학생의 지원 방식과 선택한 전략을 AI에 다시 보내 새 분석을 받습니다. 저장한 뒤에도 내용을 직접 확인해 주세요.</p>
      <ErrorBox message={error} />
      <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={busy} onClick={reanalyze}>{busy ? "분석하는 중…" : "수정 후 다시 분석하기"}</button><button className="btn-primary" disabled={busy}>{busy ? "저장하는 중…" : "확인하고 저장"}</button><button type="button" className="btn" disabled={busy} onClick={onCancel}>취소</button></div>
      </fieldset>
    </form>
  );
}
