"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ErrorBox, Loading, PageTitle, PrivacyNotice, Select } from "@/components/ui";
import { strategyTitles } from "@/lib/analysis";
import { api, messageOf, useApi } from "@/lib/client";
import { FUNCTIONS, FUNCTION_KEYS, SCHOOL_LEVELS } from "@/lib/constants";
import { disabilityText } from "@/lib/knowledge/comorbidity";
import type { MonthlyStats } from "@/lib/stats";
import { toKst } from "@/lib/time";
import { selectedPath, useSelection, validMonth, validStudent } from "@/lib/selection";
import type { ReportData, Student } from "@/lib/types";

const SOURCE = { ai: "AI 초안", template: "통계 기반 기본 문장", edited: "교사가 수정" };
type Data = ReportData & { notice?: string };

function Bars({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="break-inside-avoid">
      <h3 className="mb-2 font-bold">{title}</h3>
      <table className="w-full text-[15px]">
        <caption className="sr-only">{title}별 행동 횟수</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="w-36 py-1 pr-3 text-left font-normal">{r.label}</th>
              <td className="py-1"><div className="flex items-center gap-2"><div aria-hidden className="h-4 rounded-r bg-brand" style={{ width: `${(r.count / max) * 75}%` }} /><span className="whitespace-nowrap tabular-nums">{r.count}회</span></div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 같은 기록에서 센 두 횟수만 나란히 보여 준다. 확인하지 않은 기록은 넣지 않는다. */
function ReplacementTable({ stats: s }: { stats: MonthlyStats }) {
  const rows = [["지난달", s.prevReplacement], ["이달", s.replacement]] as const;
  const empty = !s.replacement.records && !s.prevReplacement.records;
  return (
    <section className={`sheet break-inside-avoid ${empty ? "no-print" : ""}`} aria-labelledby="alt-h">
      <h2 id="alt-h" className="text-xl font-bold">대체행동과 문제행동</h2>
      {empty
        ? <p className="mt-2 text-muted">대체행동을 쓴 횟수를 적은 기록이 없습니다. 기록을 쓸 때 &lsquo;스스로 쓴 횟수&rsquo;를 적으면 지난달과 나란히 볼 수 있습니다.</p>
        : (
          <>
            <table className="mt-3 w-full text-left tabular-nums">
              <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 font-normal">기간</th><th className="py-2 font-normal">확인한 기록</th><th className="py-2 font-normal">대체행동</th><th className="py-2 font-normal">문제행동</th></tr></thead>
              <tbody>{rows.map(([label, t]) => <tr key={label} className="border-b border-line"><th scope="row" className="py-2 font-semibold">{label}</th>{t.records ? <><td>{t.records}건</td><td>{t.uses}회</td><td>{t.incidents}회</td></> : <td colSpan={3} className="text-muted">확인한 기록 없음</td>}</tr>)}</tbody>
            </table>
            <p className="mt-3 text-sm text-muted">학생이 스스로 쓴 횟수를 적은 기록만 세고, 대체행동이 여러 가지면 합한 값입니다. 문제행동이 없던 때에 쓴 대체행동은 들어 있지 않으므로 중재 효과로 단정하지 않습니다.</p>
          </>
        )}
    </section>
  );
}

function tilesOf(s: MonthlyStats) {
  const diff = s.incidents - s.prevIncidents;
  const change = !s.prevIncidents ? "지난달 기록 없음" : diff === 0 ? "지난달과 같음" : `지난달보다 ${Math.abs(diff)}회 ${diff > 0 ? "증가" : "감소"}`;
  return [
    ["기록", `${s.records}건`, `${s.activeDays}일 동안 관찰`],
    ["행동 횟수", `${s.incidents}회`, change],
    ["평균 강도", s.avgIntensity ?? "-", "1 약함 ~ 3 강함"],
    ["평균 지속 시간", s.avgDuration == null ? "-" : `${s.avgDuration}분`, "시간을 적은 기록만"],
  ];
}

function Report({ student, month }: { student: Student; month: string }) {
  const query = new URLSearchParams({ student_id: student.id, month });
  const target = { student_id: student.id, month };
  const { data, error, reload, setData } = useApi<Data>(`/api/reports?${query}`);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading text="통계를 계산하는 중입니다" />;
  const { stats: s, report } = data;

  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    setActionError("");
    try {
      await fn();
    } catch (e) {
      setActionError(messageOf(e));
    } finally {
      setBusy("");
    }
  };
  const generate = () => {
    if (report?.source === "edited" && !window.confirm("직접 고친 글이 새 글로 바뀝니다. 계속할까요?")) return;
    void run("generate", async () => setData(await api<Data>("/api/reports", { method: "POST", body: target })));
  };
  const save = () => run("save", async () => {
    setData(await api<Data>("/api/reports", { method: "PUT", body: { ...target, narrative: draft } }));
    setDraft(null);
  });
  const remove = () => {
    if (!window.confirm("저장한 보고서 글을 삭제할까요? 행동 기록은 지워지지 않습니다.")) return;
    void run("delete", async () => {
      await api(`/api/reports?${query}`, { method: "DELETE" });
      setData({ stats: s, report: null, stale: false });
    });
  };

  return (
    <div className="space-y-5">
      <header className="sheet">
        <h2 className="text-2xl font-bold">{month.slice(0, 4)}년 {Number(month.slice(5))}월 행동 지원 보고서</h2>
        <p className="mt-1 text-muted">{student.alias} · {disabilityText(student.disability, student.co_disabilities)} · {SCHOOL_LEVELS[student.school_level]}</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">{tilesOf(s).map(([k, v, h]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-2xl font-bold">{v}</dd><dd className="text-sm text-muted">{h}</dd></div>)}</dl>
      </header>
      {!s.records && <div className="sheet text-center"><p className="font-semibold">이달에 저장된 기록이 없습니다.</p><p className="mt-1 text-muted">{student.alias}의 {month} 발생 기록을 표시합니다. 보고서는 저장일이 아니라 발생 일시의 달로 집계합니다.</p><div className="no-print mt-4 flex justify-center gap-3"><Link className="btn" href={`/records?student=${student.id}&month=`}>전체 기록 보기</Link><Link className="btn-primary" href={`/records/new?student=${student.id}`}>기록하기</Link></div></div>}
      {s.records > 0 && (
        <section className="sheet grid gap-x-10 gap-y-7 md:grid-cols-2 print:grid-cols-2" aria-label="발생 양상">
          <Bars title="추정되는 기능" rows={FUNCTION_KEYS.map((k) => ({ label: FUNCTIONS[k].label, count: s.byFunction[k] })).filter((r) => r.count)} />
          <Bars title="주별 변화" rows={s.byWeek} />
          <Bars title="시간대" rows={s.byTime} />
          <Bars title="장소" rows={s.byPlace} />
          <Bars title="요일" rows={s.byWeekday} />
          <div><h3 className="mb-2 font-bold">자주 선택한 전략</h3><ul className="list-disc pl-5">{strategyTitles(s.topStrategies).map((t) => <li key={t}>{t}</li>)}</ul></div>
        </section>
      )}
      {s.records > 0 && <ReplacementTable stats={s} />}
      {(s.records > 0 || report) && (
        <section className="sheet" aria-labelledby="opinion">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="opinion" className="text-xl font-bold">종합 의견</h2>{report && <span className="no-print chip">{SOURCE[report.source]}</span>}</div>
          {data.stale && <p className="notice no-print mt-3">이 글을 쓴 뒤 기록이 바뀌었습니다. 글을 다시 만들거나 숫자를 확인해 주세요.</p>}
          {data.notice && <p role="status" className="notice no-print mt-3">{data.notice}</p>}
          {draft != null
            ? <div className="mt-3 space-y-3"><PrivacyNotice /><textarea aria-label="종합 의견" className="field" rows={14} maxLength={5000} value={draft} onChange={(e) => setDraft(e.target.value)} /></div>
            : report
              ? <p className="mt-3 whitespace-pre-wrap">{report.narrative}</p>
              : <p className="no-print mt-3 text-muted">위 통계를 바탕으로 요약, 해석, 다음 달 지원 방향을 만듭니다. 숫자는 앱이 계산하고 AI는 문장만 씁니다.</p>}
          <div className="no-print mt-4 space-y-3">
            {draft == null && <p className="text-sm text-muted">AI로 글을 만들면 장애영역·학교급·월별 통계와 선택한 전략이 구글로 전송됩니다. 무료 서비스라 구글이 내용을 검토하거나 개선에 쓸 수 있습니다.</p>}
            <ErrorBox message={actionError} />
            <div className="flex flex-wrap gap-2">
              {draft != null ? (
                <><button className="btn-primary" disabled={!!busy || !draft.trim()} onClick={save}>{busy === "save" ? "저장하는 중…" : "저장"}</button><button className="btn" onClick={() => setDraft(null)}>취소</button></>
              ) : (
                <>
                  <button className={report ? "btn" : "btn-primary"} disabled={!!busy} onClick={generate}>{busy === "generate" ? "작성하는 중…" : report ? "글 다시 만들기" : "보고서 글 만들기"}</button>
                  {report && <><button className="btn" disabled={!!busy} onClick={() => setDraft(report.narrative)}>글 수정</button><button className="btn-primary" onClick={() => window.print()}>인쇄·PDF 저장</button><button className="btn-danger" disabled={!!busy} onClick={remove}>글 삭제</button></>}
                </>
              )}
            </div>
          </div>
        </section>
      )}
      <p className="text-sm text-muted">기능은 교사의 관찰 기록에 근거한 가설이며 진단이 아닙니다. 기록이 적으면 실제 양상과 다를 수 있습니다.</p>
    </div>
  );
}

function Reports({ params }: { params: ReturnType<typeof useSearchParams> }) {
  const router = useRouter();
  const urlStudent = params.get("student");
  const urlMonth = params.get("month");
  const { selection, setSelection } = useSelection();
  const { data, error, reload } = useApi<{ students: Student[] }>("/api/students");
  const [picked, setPicked] = useState(() => validStudent(params.get("student") ?? "") ? params.get("student")! : selection.student);
  const [month, setMonth] = useState(() => validMonth(params.get("month") ?? "") ? params.get("month")! : validMonth(selection.month) ? selection.month : toKst(new Date()).month);
  const student = data?.students.find((s) => s.id === picked) ?? data?.students[0];
  useEffect(() => {
    if (!data || !student) return;
    if (selection.student !== student.id || selection.month !== month) setSelection({ student: student.id, month });
    if (urlStudent !== student.id || urlMonth !== month) router.replace(selectedPath("/reports", { student: student.id, month }));
  }, [data, student, month, urlStudent, urlMonth, selection.student, selection.month, router, setSelection]);
  const choose = (nextStudent: string, nextMonth: string) => {
    setPicked(nextStudent);
    setMonth(nextMonth);
    setSelection({ student: nextStudent, month: nextMonth });
    router.replace(selectedPath("/reports", { student: nextStudent, month: nextMonth }));
  };
  return (
    <>
      <div className="no-print"><PageTitle title="월별 보고서">학생과 달을 고르면 저장된 기록으로 통계를 계산합니다.</PageTitle><ErrorBox message={error} onRetry={reload} /></div>
      {!data && !error && <Loading />}
      {data && !student && <div className="sheet text-center"><p className="font-semibold">먼저 학생을 등록해 주세요.</p><Link className="btn-primary mt-4" href="/students">학생 등록하러 가기</Link></div>}
      {data && student && (
        <>
          <div className="no-print sheet mb-5 grid gap-4 sm:grid-cols-2">
            <Select label="학생" value={student.id} options={Object.fromEntries(data.students.map((s) => [s.id, s.alias]))} onChange={(v) => choose(v, month)} />
            <label className="block"><span className="label">달</span><input className="field" type="month" required value={month} onChange={(e) => e.target.value && choose(student.id, e.target.value)} /></label>
          </div>
          <Report key={`${student.id}${month}`} student={student} month={month} />
        </>
      )}
    </>
  );
}
function ReportsRoute() {
  const params = useSearchParams();
  return <Reports key={params.toString()} params={params} />;
}
export default function ReportsPage() {
  return <Suspense fallback={<Loading />}><ReportsRoute /></Suspense>;
}
