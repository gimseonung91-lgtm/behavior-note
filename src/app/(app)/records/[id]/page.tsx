"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HealthNotice, SafetyNotice, StrategyItem } from "@/components/evidence";
import { RecordEditor } from "@/components/record-editor";
import { ErrorBox, Loading, PageTitle } from "@/components/ui";
import { hasHealthClue, needsSafetyNotice } from "@/lib/analysis";
import { api, messageOf, useApi } from "@/lib/client";
import { CONFIDENCES, DISABILITIES, FUNCTIONS, INTENSITIES } from "@/lib/constants";
import { fromDetail } from "@/lib/editor";
import { formatKst, toKst } from "@/lib/time";
import { selectedPath, useSelection } from "@/lib/selection";
import type { RecordDetail, Student } from "@/lib/types";

const SOURCE_LABEL = { ai: "AI 초안을 교사가 확인", manual: "교사가 직접 작성", sample: "가상 예시" };

export default function RecordPage() {
  const { setSelection } = useSelection();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, reload } = useApi<{ record: RecordDetail }>(`/api/records/${id}`);
  useEffect(() => { if (data?.record) setSelection({ student: data.record.student_id, month: toKst(data.record.occurred_at).month }); }, [data, setSelection]);
  const students = useApi<{ students: Student[] }>("/api/students");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const r = data.record;
  const recordSelection = { student: r.student_id, month: toKst(r.occurred_at).month };

  if (editing && students.data) return (
    <>
      <PageTitle title="기록 수정" />
      <RecordEditor id={id} initial={fromDetail(r)} students={students.data.students} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); window.scrollTo({ top: 0 }); }} />
    </>
  );

  const remove = async () => {
    if (!window.confirm("이 기록을 삭제할까요? 되돌릴 수 없습니다.")) return;
    setBusy(true);
    try {
      await api(`/api/records/${id}`, { method: "DELETE" });
      router.push(selectedPath("/records", recordSelection));
    } catch (e) {
      setActionError(messageOf(e));
      setBusy(false);
    }
  };
  const boxes = [
    ["A 선행사건", r.antecedent, "border-ante bg-ante-soft", "text-ante"],
    ["B 행동", r.behavior, "border-beh bg-beh-soft", "text-beh"],
    ["C 후속결과", r.consequence, "border-cons bg-cons-soft", "text-cons"],
  ];
  const changedFrom = r.ai_draft && r.ai_draft.function !== r.function ? FUNCTIONS[r.ai_draft.function].label : null;

  return (
    <div className="space-y-5">
      <PageTitle title="ABC 관찰 기록" action={<div className="no-print flex flex-wrap gap-2"><button className="btn" onClick={() => window.print()}>인쇄</button><button className="btn" disabled={!students.data} onClick={() => setEditing(true)}>수정</button><button className="btn-danger" disabled={busy} onClick={remove}>삭제</button></div>}>
        {[r.alias, DISABILITIES[r.disability], formatKst(r.occurred_at), r.place].filter(Boolean).join(" · ")}
      </PageTitle>
      <ErrorBox message={actionError} />
      <div className="no-print flex flex-wrap gap-4 text-sm"><Link href={selectedPath("/reports", recordSelection)} onClick={() => setSelection(recordSelection)} className="text-brand underline">이 기록의 월별보고서 보기</Link><Link href={selectedPath("/records", recordSelection)} onClick={() => setSelection(recordSelection)} className="text-brand underline">같은 학생·달 기록 목록</Link></div>
      {needsSafetyNotice(r) && <SafetyNotice />}
      {(r.function === "physical" || hasHealthClue(r)) && <HealthNotice />}
      <section className="sheet" aria-label="관찰 내용">
        {r.setting_event && <p className="mb-4"><strong>배경사건</strong> {r.setting_event}</p>}
        <dl className="grid gap-3 lg:grid-cols-3">{boxes.map(([name, text, box, tone]) => <div key={name} className={`rounded-md border-t-4 p-4 ${box}`}><dt className={`font-bold ${tone}`}>{name}</dt><dd className="mt-1">{text}</dd></div>)}</dl>
        <p className="mt-4 text-muted">횟수 {r.frequency}회 · 지속 시간 {r.duration_min == null ? "기록 없음" : `${Number(r.duration_min)}분`} · 강도 {INTENSITIES[r.intensity as 1 | 2 | 3]}</p>
      </section>
      <section className="sheet space-y-4" aria-label="분석">
        <div>
          <h2 className="text-xl font-bold">기능 가설: {FUNCTIONS[r.function].label}</h2>
          <p className="text-sm text-muted">확신 수준 {CONFIDENCES[r.confidence]} · {SOURCE_LABEL[r.source]}{changedFrom && ` · AI 초안의 '${changedFrom}'에서 교사가 변경`}</p>
        </div>
        {r.rationale && <p className="whitespace-pre-wrap">{r.rationale}</p>}
        {r.replacement_behaviors.length > 0 && <div><h3 className="font-bold">대체행동</h3><ul className="mt-2 space-y-3">{r.replacement_behaviors.map((x, i) => <li key={i} className="border-l-4 border-brand pl-3"><p className="font-semibold">{x.behavior}</p><p>{x.how}</p>{x.used != null && <p className="text-sm text-muted">이 상황에서 스스로 쓴 횟수 {x.used}회</p>}</li>)}</ul></div>}
        {r.strategy_ids.length > 0 && <div><h3 className="font-bold">지원 전략</h3><div className="mt-2 space-y-4">{r.strategy_ids.map((s) => {
          const recommendation = r.strategy_recommendations?.find((x) => x.strategy_id === s);
          return <div key={s}><StrategyItem id={s} />{recommendation && <p className="mt-2 rounded-md bg-brand-soft p-3"><strong>{recommendation.personalized ? "이 상황에서의 적용" : "기본 전략 안내 · 현재 상황에 맞는지 확인"}</strong><br />{recommendation.recommendation}</p>}</div>;
        })}</div></div>}
        {r.needs_check.length > 0 && <div><h3 className="font-bold">더 확인할 점</h3><ul className="mt-1 list-disc pl-5">{r.needs_check.map((q) => <li key={q}>{q}</li>)}</ul></div>}
        {r.teacher_note && <div><h3 className="font-bold">교사 메모</h3><p className="whitespace-pre-wrap">{r.teacher_note}</p></div>}
      </section>
      {r.raw_text && <section className="sheet"><h2 className="font-bold">처음 적은 글</h2><p className="mt-1 whitespace-pre-wrap text-muted">{r.raw_text}</p></section>}
    </div>
  );
}
