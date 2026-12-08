"use client";
import Link from "next/link";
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
      <p className="mt-1 text-muted">아이디와 비밀번호를 입력하세요.</p>
      <form method="post" onSubmit={submit} className="mt-5 space-y-4">
        <label className="block"><span className="label">아이디</span><input className="field" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required /></label>
        <label className="block"><span className="label">비밀번호</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
        <ErrorBox message={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "로그인하는 중…" : "로그인"}</button>
      </form>
      <p className="mt-4 text-center">처음이신가요? <Link href="/signup" className="text-brand underline">회원가입</Link></p>
      <p className="mt-4 text-center text-sm text-muted">브라우저를 완전히 닫으면 로그아웃됩니다. 함께 쓰는 컴퓨터에서는 다 쓴 뒤 로그아웃을 꼭 눌러 주세요.</p>
      <p className="mt-1 text-center text-sm text-muted">비밀번호를 잊었다면 관리자에게 재설정을 요청하세요.</p>
      <div className="mt-5"><PrivacyNotice /></div>
    </div>
  );
}
