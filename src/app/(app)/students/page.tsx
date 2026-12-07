"use client";
import Link from "next/link";
import { useState } from "react";
import { ErrorBox, Loading, PageTitle, PrivacyNotice, Select } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/client";
import { COMMUNICATIONS, DISABILITIES, SCHOOL_LEVELS } from "@/lib/constants";
import type { Student } from "@/lib/types";

type Form = Pick<Student, "alias" | "disability" | "school_level" | "communication">;
const EMPTY: Form = { alias: "", disability: "asd", school_level: "elementary", communication: "limited" };
const toForm = ({ alias, disability, school_level, communication }: Student): Form => ({ alias, disability, school_level, communication });

function StudentForm({ initial, onSave, onCancel }: { initial: Form; onSave: (f: Form) => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setForm({ ...form, [k]: v });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(form);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <form className="sheet mb-5 space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">별칭 *</span>
          <input className="field" required maxLength={20} value={form.alias} onChange={(e) => set("alias")(e.target.value)} placeholder="예: 구름, 초록이" />
          <span className="mt-1 block text-sm text-muted">이름, 초성, 학번처럼 누구인지 알 수 있는 말은 쓰지 마세요.</span>
        </label>
        <Select label="장애영역" value={form.disability} options={DISABILITIES} onChange={set("disability")} />
        <Select label="학교급" value={form.school_level} options={SCHOOL_LEVELS} onChange={set("school_level")} />
        <Select label="주된 의사소통 방식" value={form.communication} options={COMMUNICATIONS} onChange={set("communication")} />
      </div>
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
            <p className="mt-1 text-muted">{DISABILITIES[s.disability]} · {SCHOOL_LEVELS[s.school_level]} · {COMMUNICATIONS[s.communication]}</p>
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
