"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { ErrorBox, Loading, PageTitle } from "@/components/ui";
import { useApi } from "@/lib/client";
import { FUNCTIONS } from "@/lib/constants";
import { formatKst } from "@/lib/time";
import { selectedPath, useSelection, validMonth, validStudent } from "@/lib/selection";
import type { RecordDetail, Student } from "@/lib/types";

const query = (o: Record<string, string>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();

function Records() {
  const router = useRouter();
  const params = useSearchParams();
  const { selection, setSelection } = useSelection();
  const requestedStudent = validStudent(params.get("student") ?? "") ? params.get("student")! : params.has("student") ? "" : selection.student;
  const month = validMonth(params.get("month") ?? "") ? params.get("month")! : params.has("month") ? "" : selection.month;
  const explicitSelection = params.has("student") || params.has("month");
  const students = useApi<{ students: Student[] }>("/api/students");
  const student = students.data && requestedStudent && !students.data.students.some((s) => s.id === requestedStudent) ? "" : requestedStudent;
  const { data, error, loading, reload } = useApi<{ records: RecordDetail[] }>(`/api/records?${query({ student_id: student, month })}`);
  const normalized = useRef("");
  useEffect(() => { if (explicitSelection && (selection.student !== student || selection.month !== month)) setSelection({ student, month }); }, [explicitSelection, student, month, selection.student, selection.month, setSelection]);
  useEffect(() => { if (requestedStudent && student !== requestedStudent) { const path = selectedPath("/records", { student: "", month }); if (normalized.current !== path) { normalized.current = path; setSelection({ student: "", month }); router.replace(path); } } else normalized.current = ""; }, [requestedStudent, student, month, setSelection, router]);
  const filter = (s: string, m: string) => { setSelection({ student: s, month: m }); router.replace(selectedPath("/records", { student: s, month: m })); };
  return (
    <>
      <div className="sheet mb-5 grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">학생</span><select className="field" value={student} onChange={(e) => filter(e.target.value, month)}><option value="">모든 학생</option>{students.data?.students.map((s) => <option key={s.id} value={s.id}>{s.alias}</option>)}</select></label>
        <label className="block"><span className="label">달</span><input className="field" type="month" value={month} onChange={(e) => filter(student, e.target.value)} /></label>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {loading && <Loading />}
      {data && !data.records.length && <div className="sheet text-center text-muted">조건에 맞는 기록이 없습니다.</div>}
      <ul className="space-y-3">
        {data?.records.map((r) => (
          <li key={r.id}>
            <Link href={`/records/${r.id}`} className="sheet block hover:border-brand">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><strong>{r.alias}</strong><span className="text-sm text-muted">{formatKst(r.occurred_at)} {r.place}</span><span className="chip sm:ml-auto">가설: {FUNCTIONS[r.function].label}</span></div>
              <p className="mt-2">{r.behavior}</p>
            </Link>
          </li>
        ))}
      </ul>
      {data?.records.length === 200 && <p className="mt-4 text-sm text-muted">최근 200건까지만 보입니다. 달을 골라 좁혀 보세요.</p>}
    </>
  );
}

export default function Page() {
  return <><PageTitle title="기록 목록" action={<Link className="btn-primary" href="/records/new">기록하기</Link>} /><Suspense fallback={<Loading />}><Records /></Suspense></>;
}
