"use client";
import { useState } from "react";
import { ErrorBox, PrivacyNotice } from "@/components/ui";
import { api, messageOf, reopen } from "@/lib/client";

export function LoginForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { mustChange } = await api<{ mustChange: boolean }>("/api/auth/login", { method: "POST", body: { login: f.get("login"), password: f.get("password") } });
      reopen(mustChange ? "/account" : "/students");
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <div className="sheet mx-auto max-w-md">
      <h1 className="text-2xl font-bold">로그인</h1>
      <p className="mt-1 text-muted">관리자가 만들어 준 아이디로 로그인하세요. 이메일로 만든 계정은 이메일 전체를 입력하세요.</p>
      <form method="post" onSubmit={submit} className="mt-5 space-y-4">
        <label className="block"><span className="label">아이디</span><input className="field" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required /></label>
        <label className="block"><span className="label">비밀번호</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
        <ErrorBox message={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "로그인하는 중…" : "로그인"}</button>
      </form>
      <div className="mt-5"><PrivacyNotice /></div>
    </div>
  );
}
