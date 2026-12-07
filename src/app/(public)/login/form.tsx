"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorBox } from "@/components/ui";
import { api, messageOf } from "@/lib/client";

export function LoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", { method: "POST", body: { email: f.get("email"), password: f.get("password") } });
      router.push("/students");
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <div className="sheet mx-auto max-w-md">
      <h1 className="text-2xl font-bold">로그인</h1>
      <p className="mt-1 text-muted">교사용 계정으로 로그인하세요. 계정은 관리자가 만들어 드립니다.</p>
      <form method="post" onSubmit={submit} className="mt-5 space-y-4">
        <label className="block"><span className="label">이메일</span><input className="field" name="email" type="email" autoComplete="username" required /></label>
        <label className="block"><span className="label">비밀번호</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>
        <ErrorBox message={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "로그인하는 중…" : "로그인"}</button>
      </form>
    </div>
  );
}
