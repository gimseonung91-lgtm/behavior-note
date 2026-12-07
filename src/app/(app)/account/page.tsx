"use client";
import { useState } from "react";
import { ErrorBox, Loading, PageTitle } from "@/components/ui";
import { api, messageOf, reopen, useApi } from "@/lib/client";

type Me = { login: string; admin: boolean; shared: boolean; mustChange: boolean };

export default function AccountPage() {
  const { data: me, error: loadError, reload } = useApi<Me>("/api/me");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [leaveError, setLeaveError] = useState("");
  if (loadError) return <ErrorBox message={loadError} onRetry={reload} />;
  if (!me) return <Loading />;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("next") !== f.get("again")) return setError("새 비밀번호 두 칸이 서로 다릅니다.");
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/password", { method: "POST", body: { current: f.get("current"), next: f.get("next") } });
      window.alert("비밀번호를 바꿨습니다. 새 비밀번호로 다시 로그인해 주세요.");
      reopen("/login");
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  const withdraw = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    if (!window.confirm("탈퇴하면 학생, 기록, 보고서가 모두 지워지고 되돌릴 수 없습니다. 탈퇴할까요?")) return;
    setBusy(true);
    setLeaveError("");
    try {
      await api("/api/me", { method: "DELETE", body: { password } });
      window.alert("탈퇴했습니다. 자료를 모두 지웠습니다.");
      reopen("/login");
    } catch (err) {
      setLeaveError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <>
      <PageTitle title="내 계정">아이디: {me.login}</PageTitle>
      <p className="mb-5 max-w-2xl text-muted">다른 교사는 내 기록을 볼 수 없습니다. 다만 관리자가 비밀번호를 재설정하면 그 비밀번호로 로그인해 기록을 볼 수 있습니다.</p>
      {me.shared ? <p className="sheet">여러 사람이 함께 쓰는 시연용 계정이라 비밀번호를 바꿀 수 없습니다. 다른 사람도 이 계정의 내용을 볼 수 있습니다.</p> : (
        <form method="post" onSubmit={submit} className="sheet max-w-md space-y-4">
          <h2 className="text-xl font-bold">비밀번호 바꾸기</h2>
          {me.mustChange && <p className="notice">관리자가 만든 비밀번호입니다. 본인만 아는 비밀번호로 바꿔야 앱을 쓸 수 있습니다. 재설정을 부탁한 적이 없다면 관리자에게 확인하세요.</p>}
          <label className="block"><span className="label">지금 비밀번호</span><input className="field" name="current" type="password" autoComplete="current-password" required /></label>
          <label className="block"><span className="label">새 비밀번호</span><input className="field" name="next" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /><span className="mt-1 block text-sm text-muted">12자 이상. 다른 사이트에서 쓰는 비밀번호는 쓰지 마세요.</span></label>
          <label className="block"><span className="label">새 비밀번호 확인</span><input className="field" name="again" type="password" autoComplete="new-password" required /></label>
          <ErrorBox message={error} />
          <button className="btn-primary" disabled={busy}>{busy ? "바꾸는 중…" : "비밀번호 바꾸기"}</button>
        </form>
      )}
      {!me.shared && !me.admin && !me.mustChange && (
        <form method="post" onSubmit={withdraw} className="sheet mt-5 max-w-md space-y-4">
          <h2 className="text-xl font-bold">회원 탈퇴</h2>
          <p className="text-muted">학생, 기록, 보고서가 모두 지워지고 되돌릴 수 없습니다.</p>
          <label className="block"><span className="label">비밀번호</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
          <ErrorBox message={leaveError} />
          <button className="btn-danger" disabled={busy}>탈퇴하기</button>
        </form>
      )}
    </>
  );
}
