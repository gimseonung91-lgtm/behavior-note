"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RecordEditor } from "@/components/record-editor";
import { Area, ErrorBox, Loading, PageTitle, PrivacyNotice, Select } from "@/components/ui";
import { api, messageOf, RequestError, useApi } from "@/lib/client";
import { emptyValue, fromDraft, type EditorValue } from "@/lib/editor";
import type { AiDraft, NeedGuidance } from "@/lib/schemas";
import type { Student } from "@/lib/types";
import { useSelection, validStudent } from "@/lib/selection";

const EXAMPLE = "국어 시간에 받아쓰기를 시작하자 공책을 덮고 책상 밑으로 들어갔다. 5분쯤 뒤 받아쓰기가 끝나자 스스로 나왔다.";

function NewRecord() {
  const params = useSearchParams();
  const router = useRouter();
  const { selection, setSelection } = useSelection();
  const { data, error: loadError, reload } = useApi<{ students: Student[] }>("/api/students");
  const [picked, setPicked] = useState(params.get("student") ?? selection.student);
  const [text, setText] = useState("");
  const [settingEvent, setSettingEvent] = useState("");
  const [value, setValue] = useState<EditorValue | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (loadError) return <ErrorBox message={loadError} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.students.length) return <div className="sheet text-center"><p className="text-lg font-semibold">먼저 학생을 등록해 주세요.</p><Link href="/students" className="btn-primary mt-4">학생 등록하러 가기</Link></div>;

  const student = data.students.find((s) => s.id === picked)?.id ?? data.students[0].id;
  const manualValue = () => {
    const manual = emptyValue(student, text);
    setValue({ ...manual, record: { ...manual.record, setting_event: settingEvent } });
  };
  const chooseStudent = (id: string) => { setPicked(id); if (validStudent(id)) setSelection({ ...selection, student: id }); };
  const analyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { draft, need_guidance } = await api<{ draft: AiDraft; need_guidance: NeedGuidance | null }>("/api/analyze", { method: "POST", body: { student_id: student, text, context: { setting_event: settingEvent } } });
      const initial = emptyValue(student, text);
      setValue(fromDraft({ ...initial, record: { ...initial.record, setting_event: settingEvent } }, draft, need_guidance));
    } catch (err) {
      setError(messageOf(err));
      // AI 를 쓸 수 없으면 적은 글을 그대로 둔 채 직접 작성으로 넘어간다.
      if (err instanceof RequestError && err.code === "ai_unavailable") manualValue();
    } finally {
      setBusy(false);
    }
  };

  if (value) return (
    <>
      <div className="mb-5 space-y-3"><ErrorBox message={error} />{text && <blockquote className="border-l-4 border-line pl-4 text-muted">{text}</blockquote>}</div>
      <RecordEditor initial={value} students={data.students} onSaved={(id) => router.push(`/records/${id}`)} onCancel={() => { setValue(null); setError(""); }} />
    </>
  );
  return (
    <form onSubmit={analyze} className="sheet space-y-4">
      <Select label="학생" value={student} options={Object.fromEntries(data.students.map((s) => [s.id, s.alias]))} onChange={chooseStudent} />
      <Area label="배경사건 (선택)" rows={3} max={500} value={settingEvent} onChange={setSettingEvent} hint="행동 전에 있었던 수면·건강·일과 변화 등을 알고 있다면 함께 적어 주세요. 서술에 포함된 배경사건도 AI가 찾아 정리합니다." />
      <Area label="무슨 일이 있었나요?" rows={6} max={1000} required value={text} onChange={setText} hint="행동 직전의 일, 관찰한 행동, 직후의 반응을 함께 적으면 더 잘 정리됩니다." />
      <button type="button" className="min-h-9 cursor-pointer text-sm text-brand underline" onClick={() => setText(EXAMPLE)}>예시 문장 넣기</button>
      <PrivacyNotice />
      <p className="text-sm text-muted">‘AI로 ABC 정리하기’를 누르면 적은 글과 배경사건, 학생의 장애영역·학교급·의사소통 방식, 욕구 관찰 결과와 학생 특징 메모, 최근 기록의 기능이 구글로 전송됩니다. 적지 않은 A·B·C나 장소는 AI가 추론해 채우고, 무엇을 추론했는지 표시합니다. 무료 서비스라 구글이 내용을 검토하거나 개선에 쓸 수 있습니다. ‘직접 작성하기’는 구글로 보내지 않습니다.</p>
      <ErrorBox message={error} />
      <div className="flex flex-wrap gap-2"><button className="btn-primary" disabled={busy}>{busy ? "정리하는 중…" : "AI로 ABC 정리하기"}</button><button type="button" className="btn" disabled={busy} onClick={manualValue}>직접 작성하기</button></div>
      {busy && <p role="status" className="text-muted">AI가 정리하고 있습니다. 길면 50초쯤 걸릴 수 있습니다.</p>}
    </form>
  );
}

export default function Page() {
  return <><PageTitle title="기록하기">짧게 적으면 ABC 관찰지로 정리합니다. 저장하기 전에 직접 고칠 수 있습니다.</PageTitle><Suspense fallback={<Loading />}><NewRecord /></Suspense></>;
}
