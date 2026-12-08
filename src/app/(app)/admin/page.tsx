"use client";
import { useState } from "react";
import { ErrorBox, Loading, PageTitle, PrivacyNotice, Select } from "@/components/ui";
import type { Account, AccountAction } from "@/lib/accounts";
import { api, messageOf, useApi } from "@/lib/client";
import { formatKst } from "@/lib/time";

type Issued = { login: string; password: string };
const STATES = { all: "전체", active: "사용 중", mustChange: "비밀번호 변경 전", shared: "시연용", disabled: "사용 중지", admin: "관리자" };
type State = keyof typeof STATES;
const stateOf = (a: Account): State => (a.disabled ? "disabled" : a.admin ? "admin" : a.shared ? "shared" : a.mustChange ? "mustChange" : "active");
const WEEK_MS = 7 * 86_400_000;

function IssuedPassword({ value, onClose }: { value: Issued; onClose: () => void }) {
  const [copied, setCopied] = useState("");
  const copy = () => navigator.clipboard.writeText(`아이디: ${value.login}\n비밀번호: ${value.password}`).then(() => setCopied("복사했습니다."), () => setCopied("복사하지 못했습니다. 직접 적어 주세요."));
  return (
    <section role="status" className="sheet border-2 border-brand">
      <h2 className="text-xl font-bold">새 비밀번호는 지금 한 번만 보입니다</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1"><dt className="text-muted">아이디</dt><dd className="break-all font-mono font-bold">{value.login}</dd><dt className="text-muted">비밀번호</dt><dd className="break-all font-mono font-bold">{value.password}</dd></dl>
      <p className="mt-3 text-muted">본인에게 직접 전달하세요. 단체 대화방이나 공개된 문서에 올리지 마세요. 놓쳤다면 다시 재설정하면 됩니다.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button className="btn-primary" onClick={copy}>복사</button><button className="btn" onClick={onClose}>전달했습니다. 닫기</button><span role="status" className="text-sm text-muted">{copied}</span></div>
    </section>
  );
}

function Member({ a, busy, act, remove }: { a: Account; busy: boolean; act: (a: Account, action: AccountAction, question: string) => void; remove: (a: Account) => void }) {
  return (
    <li className="sheet flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><p className="break-all font-bold">{a.login} <span className="chip ml-1">{STATES[stateOf(a)]}</span></p><p className="text-sm text-muted">가입 {formatKst(a.created_at).slice(0, 10)} · 마지막 로그인 {a.last_sign_in_at ? formatKst(a.last_sign_in_at) : "없음"}</p></div>
      {!a.admin && (
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={busy} onClick={() => act(a, "reset", `'${a.login}'의 비밀번호를 새로 만들까요? 요청한 사람이 본인인지 먼저 확인하세요. 지금 비밀번호는 쓸 수 없게 됩니다.`)}>비밀번호 재설정</button>
          {a.disabled
            ? <button className="btn" disabled={busy} onClick={() => act(a, "enable", `'${a.login}' 계정을 다시 쓸 수 있게 할까요?`)}>다시 사용</button>
            : <button className="btn" disabled={busy} onClick={() => act(a, "disable", `'${a.login}' 계정을 중지할까요? 로그인한 화면도 바로 막힙니다. 기록은 지워지지 않습니다.`)}>사용 중지</button>}
          <button className="btn-danger" disabled={busy} onClick={() => remove(a)}>탈퇴 처리</button>
        </div>
      )}
    </li>
  );
}

export default function AdminPage() {
  const { data, error, loading, reload } = useApi<{ accounts: Account[] }>("/api/admin/users");
  const [now] = useState(() => Date.now());
  const [search, setSearch] = useState("");
  const [state, setState] = useState<State>("all");
  const [issued, setIssued] = useState<Issued | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const run = async (fn: () => Promise<Partial<Issued>>) => {
    setBusy(true);
    setActionError("");
    try {
      const r = await fn();
      setIssued(r.login && r.password ? { login: r.login, password: r.password } : null);
      reload();
    } catch (e) {
      setActionError(messageOf(e));
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0 });
    }
  };
  const act = (a: Account, action: AccountAction, question: string) => {
    if (window.confirm(question)) void run(() => api(`/api/admin/users/${a.id}`, { method: "POST", body: { action } }));
  };
  const addDemo = () => {
    if (window.confirm("여러 사람이 함께 쓰는 빈 계정을 만들까요? 과제 채점처럼 계정을 나눠 줄 때 쓰고, 지어낸 사례만 적습니다.")) void run(() => api("/api/admin/users", { method: "POST" }));
  };
  const remove = (a: Account) => {
    const confirm = window.prompt(`이 회원의 학생, 기록, 보고서가 모두 지워지고 되돌릴 수 없습니다.\n계속하려면 아이디 '${a.login}'을 그대로 입력하세요.`);
    if (confirm !== null) void run(() => api(`/api/admin/users/${a.id}`, { method: "DELETE", body: { confirm } }));
  };

  const all = data?.accounts ?? [];
  const shown = all.filter((a) => (state === "all" || stateOf(a) === state) && a.login.toLowerCase().includes(search.trim().toLowerCase()));
  const tiles = [
    ["전체 회원", all.length],
    ["최근 7일 가입", all.filter((a) => now - Date.parse(a.created_at) < WEEK_MS).length],
    ["최근 7일 로그인", all.filter((a) => a.last_sign_in_at && now - Date.parse(a.last_sign_in_at) < WEEK_MS).length],
    ["사용 중지", all.filter((a) => a.disabled).length],
  ];
  return (
    <>
      <PageTitle title="관리자 콘솔">가입한 회원을 확인하고 관리합니다. 관리자에게만 보이는 화면입니다.</PageTitle>
      <div className="space-y-5">
        {issued && <IssuedPassword value={issued} onClose={() => setIssued(null)} />}
        <ErrorBox message={error} onRetry={reload} />
        <ErrorBox message={actionError} />
        {loading && <Loading />}
        {data && (
          <>
            <dl className="sheet grid grid-cols-2 gap-4 sm:grid-cols-4">{tiles.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-2xl font-bold">{v}명</dd></div>)}</dl>
            <section aria-labelledby="members">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="members" className="text-xl font-bold">회원 목록</h2><button className="btn" disabled={busy} onClick={addDemo}>시연용 계정 만들기</button></div>
              <div className="my-3 grid gap-4 sm:grid-cols-2">
                <label className="block"><span className="label">아이디 검색</span><input className="field" type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
                <Select label="상태" value={state} options={STATES} onChange={setState} />
              </div>
              {shown.length ? <ul className="space-y-3">{shown.map((a) => <Member key={a.id} a={a} busy={busy} act={act} remove={remove} />)}</ul> : <p className="sheet text-center text-muted">조건에 맞는 회원이 없습니다.</p>}
            </section>
          </>
        )}
        <PrivacyNotice />
        <p className="text-sm text-muted">이 화면에서는 회원의 학생 기록을 볼 수 없습니다. 다만 비밀번호를 재설정한 사람은 그 계정으로 로그인할 수 있으므로, 요청한 사람이 본인인지 직접 확인한 뒤에만 재설정하세요. 확인할 수 없으면 재설정하지 마세요.</p>
      </div>
    </>
  );
}
