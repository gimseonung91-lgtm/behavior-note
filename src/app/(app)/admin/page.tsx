"use client";
import { useState } from "react";
import { ErrorBox, Loading, PageTitle, PrivacyNotice } from "@/components/ui";
import type { Account, AccountAction } from "@/lib/accounts";
import { api, messageOf, useApi } from "@/lib/client";
import { formatKst } from "@/lib/time";

type Issued = { login: string; password: string };

function IssuedPassword({ value, onClose }: { value: Issued; onClose: () => void }) {
  const [copied, setCopied] = useState("");
  const copy = () => navigator.clipboard.writeText(`아이디: ${value.login}\n비밀번호: ${value.password}`).then(() => setCopied("복사했습니다."), () => setCopied("복사하지 못했습니다. 직접 적어 주세요."));
  return (
    <section role="status" className="sheet mb-5 border-2 border-brand">
      <h2 className="text-xl font-bold">비밀번호는 지금 한 번만 보입니다</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1"><dt className="text-muted">아이디</dt><dd className="font-mono font-bold">{value.login}</dd><dt className="text-muted">비밀번호</dt><dd className="break-all font-mono font-bold">{value.password}</dd></dl>
      <p className="mt-3 text-muted">본인에게 직접 전달하세요. 단체 대화방이나 공개된 문서에 올리지 마세요. 놓쳤다면 비밀번호를 다시 만들면 됩니다.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button className="btn-primary" onClick={copy}>복사</button><button className="btn" onClick={onClose}>전달했습니다. 닫기</button><span role="status" className="text-sm text-muted">{copied}</span></div>
    </section>
  );
}

const stateOf = (a: Account) => (a.disabled ? "사용 중지" : a.admin ? "관리자" : a.shared ? "시연용" : a.mustChange ? "비밀번호 변경 전" : "사용 중");

export default function AdminPage() {
  const { data, error, loading, reload } = useApi<{ accounts: Account[] }>("/api/admin/users");
  const [login, setLogin] = useState("");
  const [shared, setShared] = useState(false);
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
      window.scrollTo({ top: 0 });
      return true;
    } catch (e) {
      setActionError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => api("/api/admin/users", { method: "POST", body: { login, shared } }))) {
      setLogin("");
      setShared(false);
    }
  };
  const act = (a: Account, action: AccountAction, question: string) => {
    if (window.confirm(question)) void run(() => api(`/api/admin/users/${a.id}`, { method: "POST", body: { action } }));
  };

  return (
    <>
      <PageTitle title="계정 관리">교사용 아이디와 비밀번호를 만듭니다. 관리자에게만 보이는 화면입니다.</PageTitle>
      {issued && <IssuedPassword value={issued} onClose={() => setIssued(null)} />}
      <div className="space-y-5">
        <PrivacyNotice />
        <ErrorBox message={error} onRetry={reload} />
        <form onSubmit={create} className="sheet space-y-4">
          <h2 className="text-xl font-bold">새 계정 만들기</h2>
          <label className="block max-w-md"><span className="label">아이디</span><input className="field" required minLength={4} maxLength={20} autoComplete="off" autoCapitalize="none" spellCheck={false} value={login} onChange={(e) => setLogin(e.target.value)} placeholder="예: teacher01" /><span className="mt-1 block text-sm text-muted">영문자로 시작하는 4~20자. 영문으로 쓴 이름, 학교명, 생일, 전화번호를 넣지 마세요.</span></label>
          <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-brand" checked={shared} onChange={(e) => setShared(e.target.checked)} /><span>여러 사람이 함께 쓰는 시연용 계정<span className="block text-sm text-muted">비밀번호를 바꿀 수 없습니다. 과제 채점처럼 계정을 나눠 줄 때만 고르세요.</span></span></label>
          <p className="text-sm text-muted">비밀번호는 서버가 무작위로 만듭니다. 시연용이 아닌 계정은 첫 로그인 때 본인이 바꿔야 합니다.</p>
          <ErrorBox message={actionError} />
          <button className="btn-primary" disabled={busy}>{busy ? "처리하는 중…" : "계정 만들기"}</button>
        </form>
        {loading && <Loading />}
        {data && (
          <section aria-labelledby="list">
            <h2 id="list" className="mb-3 text-xl font-bold">계정 {data.accounts.length}개</h2>
            <ul className="space-y-3">
              {data.accounts.map((a) => (
                <li key={a.id} className="sheet flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0"><p className="break-all font-bold">{a.login} <span className="chip ml-1">{stateOf(a)}</span></p><p className="text-sm text-muted">만든 날 {formatKst(a.created_at).slice(0, 10)} · 마지막 로그인 {a.last_sign_in_at ? formatKst(a.last_sign_in_at) : "없음"}</p></div>
                  {!a.admin && (
                    <div className="flex flex-wrap gap-2">
                      <button className="btn" disabled={busy} onClick={() => act(a, "reset", `'${a.login}'의 비밀번호를 새로 만들까요? 지금 비밀번호는 쓸 수 없게 됩니다.`)}>비밀번호 재설정</button>
                      <button className="btn" disabled={busy} onClick={() => act(a, a.shared ? "unshare" : "share", a.shared ? `'${a.login}'을 개인 계정으로 바꾸고 비밀번호를 새로 만들까요?` : `'${a.login}'을 여러 사람이 함께 쓰는 시연용으로 바꾸고 비밀번호를 새로 만들까요? 이 계정에 저장된 기록을 함께 쓰는 사람이 모두 볼 수 있습니다.`)}>{a.shared ? "시연용 해제" : "시연용으로"}</button>
                      {a.disabled
                        ? <button className="btn" disabled={busy} onClick={() => act(a, "enable", `'${a.login}' 계정을 다시 쓸 수 있게 할까요?`)}>다시 사용</button>
                        : <button className="btn-danger" disabled={busy} onClick={() => act(a, "disable", `'${a.login}' 계정을 중지할까요? 로그인한 화면도 바로 막힙니다. 기록은 지워지지 않습니다.`)}>사용 중지</button>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="text-sm text-muted">이 화면에서는 다른 교사의 학생 기록을 볼 수 없습니다. 다만 비밀번호를 재설정한 사람은 그 계정으로 로그인할 수 있으므로, 본인이 요청했을 때만 재설정하세요.</p>
      </div>
    </>
  );
}
