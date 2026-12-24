"use client";
import Link from "next/link";
import { useState } from "react";
import { Area, ErrorBox, Loading, PageTitle, PrivacyNotice, Select } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/client";
import { SupportPlanView } from "@/components/support-plan";
import { COMMUNICATIONS, DISABILITIES, DISABILITY_KEYS, SCHOOL_LEVELS } from "@/lib/constants";
import { disabilityText } from "@/lib/knowledge/comorbidity";
import { answeredCount, NEED_ANSWERS, NEED_ITEM_COUNT, NEED_ITEMS, NEED_ITEMS_HINT, NEED_KEYS, NEED_LEVELS, NEED_MAX, NEEDS, needProfile, needSummary, type NeedKey } from "@/lib/knowledge/needs";
import type { Student } from "@/lib/types";

type Answers = (number | null)[];
type Form = Pick<Student, "alias" | "disability" | "co_disabilities" | "school_level" | "communication" | "traits"> & { needs_answers: Answers | null };
const EMPTY: Form = { alias: "", disability: "asd", co_disabilities: [], school_level: "elementary", communication: "limited", traits: "", needs_answers: null };
const toForm = ({ alias, disability, co_disabilities, school_level, communication, traits, needs_answers }: Student): Form => ({ alias, disability, co_disabilities: co_disabilities ?? [], school_level, communication, traits: traits ?? "", needs_answers: needs_answers ?? null });
const complete = (a: Answers | null): a is number[] => !!a && a.every((x) => x != null);

/** 욕구가 높은 학생을 대하는 방법. 화면에서는 접고 펼 수 있고, 인쇄할 때는 늘 펼쳐 둔다. */
function NeedGuideBody({ k }: { k: NeedKey }) {
  const n = NEEDS[k];
  return (
    <>
      <p className="mt-1">{n.strengths} 다만 채워지지 않으면 {n.unmet}</p>
      <ul className="mt-1 list-disc pl-5">{n.approach.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="mt-1"><strong>칭찬·격려</strong> {n.praise}</p>
      <p><strong>잘 통하는 말</strong> {n.phrases.join(" ")}</p>
      <p><strong>조심할 점</strong> {n.caution}</p>
    </>
  );
}

/** 학생의 욕구 관찰 결과와 대하는 방법. 학생 카드와 등록 화면에서 함께 쓴다. */
function NeedProfileView({ answers }: { answers: readonly (number | null)[] | null | undefined }) {
  const profile = needProfile(answers);
  if (!profile) {
    const done = answeredCount(answers);
    return done ? <p className="mt-2 text-sm text-muted">욕구 관찰 문항 {NEED_ITEM_COUNT}개 가운데 {done}개에 답했습니다. 모두 답하면 가장 높은 욕구와 대하는 방법이 나옵니다.</p> : null;
  }
  const title = (k: NeedKey) => `${NEEDS[k].label}가 높은 학생은 이렇게 대해 주세요`;
  return (
    <div className="mt-3 space-y-2 rounded-md bg-brand-soft p-3 text-sm">
      <p><strong>{needSummary(profile)}</strong></p>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {NEED_KEYS.map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span className="w-20 shrink-0">{NEEDS[k].short}</span>
            <span className="h-2 flex-1 rounded bg-line" aria-hidden><span className="block h-2 rounded bg-brand" style={{ width: `${(profile.scores[k] / NEED_MAX) * 100}%` }} /></span>
            <span className="w-16 shrink-0 text-right">{profile.scores[k]}/{NEED_MAX} {NEED_LEVELS[profile.levels[k]]}</span>
          </li>
        ))}
      </ul>
      {profile.top.map((k) => (
        <div key={k}>
          <details className="print:hidden" open={profile.top.length === 1}>
            <summary className="cursor-pointer font-semibold">{title(k)}</summary>
            <NeedGuideBody k={k} />
          </details>
          <div className="hidden print:block"><p className="font-semibold">{title(k)}</p><NeedGuideBody k={k} /></div>
        </div>
      ))}
      <p className="text-muted">교사 관찰로 정리한 참고 관점입니다. 문항과 점수 기준은 연수 내용을 바탕으로 이 앱이 만든 것이며, 검사 결과나 진단이 아닙니다. 행동의 기능은 ABC 기록으로 따로 살핍니다.</p>
    </div>
  );
}

function NeedQuestions({ answers, onChange }: { answers: Answers; onChange: (a: Answers) => void }) {
  return (
    <ol className="space-y-3">
      {NEED_ITEMS.map((item, i) => (
        <li key={i}>
          <fieldset>
            <legend className="text-[15px]">{i + 1}. {item.text}</legend>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {Object.entries(NEED_ANSWERS).map(([v, label]) => (
                <label key={v} className="flex min-h-9 cursor-pointer items-center gap-1 text-sm">
                  <input type="radio" className="size-4 accent-brand" name={`need-${i}`} checked={answers[i] === Number(v)} onChange={() => onChange(answers.map((x, j) => (j === i ? Number(v) : x)))} />{label}
                </label>
              ))}
            </div>
          </fieldset>
        </li>
      ))}
    </ol>
  );
}

function StudentForm({ initial, onSave, onCancel }: { initial: Form; onSave: (f: Form) => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setForm({ ...form, [k]: v });
  const answers = form.needs_answers;
  const missing = (answers ?? []).flatMap((x, i) => (x == null ? [i + 1] : []));
  /** 답을 지우면 되돌릴 수 없으므로 확인을 받는다. 저장된 답이 있으면 저장할 때 함께 지워진다는 것도 알린다. */
  const clearAnswers = () => {
    const saved = answeredCount(initial.needs_answers) > 0;
    if (!answeredCount(answers) || window.confirm(saved ? "욕구 관찰 답을 모두 지울까요? 저장하면 이 학생의 기존 욕구 관찰 결과도 지워집니다." : "욕구 관찰 답을 모두 지울까요?")) set("needs_answers")(null);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      // 일부만 답해도 저장한다. 점수는 모두 답했을 때만 계산한다.
      await onSave({ ...form, needs_answers: answeredCount(answers) ? answers : null });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <form className="sheet mb-5 space-y-4 print:hidden" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">별칭 *</span>
          <input className="field" required maxLength={20} value={form.alias} onChange={(e) => set("alias")(e.target.value)} placeholder="예: 구름, 초록이" />
          <span className="mt-1 block text-sm text-muted">이름, 초성, 학번처럼 누구인지 알 수 있는 말은 쓰지 마세요.</span>
        </label>
        {/* 주장애를 바꾸면 같은 장애가 수반장애에 남지 않게 뺀다. */}
        <div>
          <Select label="주 장애" value={form.disability} options={DISABILITIES} onChange={(v) => setForm({ ...form, disability: v, co_disabilities: form.co_disabilities.filter((k) => k !== v) })} />
          <span className="mt-1 block text-sm text-muted">특수교육대상자로 선정된 장애, 또는 지원 요구가 가장 큰 장애를 고르세요.</span>
        </div>
        <Select label="학교급" value={form.school_level} options={SCHOOL_LEVELS} onChange={set("school_level")} />
        <Select label="주된 의사소통 방식" value={form.communication} options={COMMUNICATIONS} onChange={set("communication")} />
      </div>
      <fieldset>
        <legend className="label">수반 장애 (함께 있으면 모두 고르세요)</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {DISABILITY_KEYS.filter((k) => k !== form.disability).map((k) => (
            <label key={k} className="flex min-h-9 cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-5 accent-brand" checked={form.co_disabilities.includes(k)} onChange={(e) => set("co_disabilities")(e.target.checked ? [...form.co_disabilities, k] : form.co_disabilities.filter((x) => x !== k))} />{DISABILITIES[k]}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">주 장애의 지원을 기본으로 하고, 함께 있는 장애마다 바꿀 점과 겹칠 때의 지침을 더해 지원 계획과 AI 분석에 반영합니다. 예를 들어 정서·행동장애로 선정된 학생이 ADHD 진단도 함께 받았다면 ADHD도 고르세요.</p>
        <SupportPlanView primary={form.disability} co={form.co_disabilities} />
      </fieldset>
      <Area label="학생의 특징 (선택)" rows={3} max={300} value={form.traits} onChange={set("traits")} hint="이 학생은 어떤 학생인가요? 좋아하는 것과 힘들어하는 것, 잘 통하는 칭찬·말투, 수업에서 자주 보이는 모습을 적어 주세요. 이 글은 행동을 AI로 분석할 때 구글로 함께 전송되므로 누구인지 알 수 있는 내용과 약 이름·용량 같은 건강 정보는 빼 주세요." />
      <section className="space-y-3 border-t border-line pt-4" aria-labelledby="needs-h">
        <div>
          <h3 id="needs-h" className="label">욕구 관찰 (선택)</h3>
          <p className="text-sm text-muted">수업코칭에서 다루는 다섯 기본 욕구(생존·안정, 사랑·소속, 힘·성취, 자유, 즐거움)를 바탕으로, 평소 수업에서 본 모습에 가장 가까운 답을 고르세요. 모두 답하면 가장 높은 욕구와 대하는 방법을 학생 정보에 함께 기록하고, 행동을 분석할 때 지도 방법에 반영합니다. 일부만 답해도 저장해 두고 나중에 이어서 답할 수 있습니다.</p>
          <p className="mt-1 text-sm text-muted">{NEED_ITEMS_HINT}</p>
        </div>
        {answers ? (
          <>
            <NeedQuestions answers={answers} onChange={set("needs_answers")} />
            {complete(answers) ? <NeedProfileView answers={answers} /> : missing.length < NEED_ITEM_COUNT && <p role="status" className="text-sm">아직 답하지 않은 문항: {missing.join(", ")}번. 이대로 저장해도 되고, 모두 답하면 결과가 나옵니다.</p>}
            <button type="button" className="min-h-9 cursor-pointer text-sm text-beh underline" onClick={clearAnswers}>문항 답 지우기</button>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => set("needs_answers")(NEED_ITEMS.map(() => null))}>욕구 관찰 문항에 답하기 ({NEED_ITEMS.length}문항)</button>
        )}
      </section>
      <ErrorBox message={error} />
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy ? "저장하는 중…" : "학생 저장"}</button><button type="button" className="btn" onClick={onCancel}>취소</button></div>
    </form>
  );
}

export default function StudentsPage() {
  const { data, error, loading, reload } = useApi<{ students: Student[] }>("/api/students");
  const [editing, setEditing] = useState<Student | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const save = async (form: Form) => {
    if (editing === "new") await api("/api/students", { method: "POST", body: form });
    else await api(`/api/students/${editing!.id}`, { method: "PUT", body: form });
    setEditing(null);
    reload();
  };
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setActionError("");
    try {
      await fn();
      setEditing(null);
      reload();
    } catch (e) {
      setActionError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = (s: Student) => {
    if (window.confirm(`'${s.alias}'의 기록과 보고서가 모두 지워지고 되돌릴 수 없습니다. 삭제할까요?`)) void run(() => api(`/api/students/${s.id}`, { method: "DELETE" }));
  };

  return (
    <>
      <PageTitle title="학생" action={<button className="btn-primary" onClick={() => setEditing("new")}>학생 추가</button>}>별칭으로 학생을 구분합니다. 실명은 입력하지 않습니다.</PageTitle>
      <div className="mb-5"><PrivacyNotice /></div>
      {editing && <StudentForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? EMPTY : toForm(editing)} onSave={save} onCancel={() => setEditing(null)} />}
      <div className="space-y-3"><ErrorBox message={error} onRetry={reload} /><ErrorBox message={actionError} /></div>
      {loading && <Loading />}
      {data && !data.students.length && !editing && <div className="sheet text-center"><p className="text-lg font-semibold">아직 등록한 학생이 없습니다.</p><p className="mt-1 text-muted">학생을 추가하거나 아래에서 가상의 예시 데이터를 넣어 둘러보세요.</p></div>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {data?.students.map((s) => (
          <li key={s.id} className="sheet">
            <h2 className="text-lg font-bold">{s.alias}</h2>
            <p className="mt-1 text-muted">{disabilityText(s.disability, s.co_disabilities)} · {SCHOOL_LEVELS[s.school_level]} · {COMMUNICATIONS[s.communication]}</p>
            <SupportPlanView primary={s.disability} co={s.co_disabilities} />
            {s.traits && <p className="mt-2 whitespace-pre-wrap text-sm"><strong>특징</strong> {s.traits}</p>}
            {s.needs_answers ? <NeedProfileView answers={s.needs_answers} /> : <p className="mt-2 text-sm text-muted">욕구 관찰 문항에 답하지 않았습니다. &lsquo;정보 수정&rsquo;에서 답하면 지도 방법에 반영됩니다.</p>}
            <div className="mt-4 flex flex-wrap gap-2"><Link className="btn-primary" href={`/records/new?student=${s.id}`}>기록하기</Link><Link className="btn" href={`/records?student=${s.id}`}>기록 보기</Link></div>
            <div className="mt-2 flex gap-4 text-sm">
              <button className="min-h-9 cursor-pointer underline" onClick={() => { setEditing(s); window.scrollTo({ top: 0 }); }}>정보 수정</button>
              <button className="min-h-9 cursor-pointer text-beh underline" disabled={busy} onClick={() => remove(s)}>삭제</button>
            </div>
          </li>
        ))}
      </ul>
      {data && (
        <div className="mt-8 border-t border-line pt-5">
          <button className="btn" disabled={busy} onClick={() => run(() => api("/api/sample", { method: "POST" }))}>{busy ? "처리하는 중…" : "예시 데이터 다시 넣기"}</button>
          <p className="mt-2 text-sm text-muted">지어낸 학생 3명과 기록 7건을 처음 상태로 되돌립니다. 직접 만든 학생은 그대로 둡니다.</p>
        </div>
      )}
    </>
  );
}
