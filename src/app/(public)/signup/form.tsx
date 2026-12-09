"use client";
import Link from "next/link";
import { useState } from "react";
import { ErrorBox, PrivacyNotice } from "@/components/ui";
import { api, messageOf, reopen } from "@/lib/client";

export function SignupForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("again")) return setError("비밀번호 두 칸이 서로 다릅니다.");
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/signup", { method: "POST", body: { login: f.get("login"), password: f.get("password"), adult: f.get("adult") === "on", privacy: f.get("privacy") === "on" } });
      reopen("/students");
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <div className="sheet mx-auto max-w-lg">
      <h1 className="text-2xl font-bold">회원가입</h1>
      <p className="mt-1 text-muted">아이디와 비밀번호만 정하면 됩니다. 이름, 이메일, 학교는 받지 않습니다.</p>
      <form method="post" onSubmit={submit} className="mt-5 space-y-4">
        <label className="block"><span className="label">아이디</span><input className="field" name="login" required minLength={4} maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="예: bluesky7" /><span className="mt-1 block text-sm text-muted">영문자로 시작하는 4~20자. 이름, 학교명, 생일, 전화번호를 넣지 마세요.</span></label>
        <label className="block"><span className="label">비밀번호</span><input className="field" name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" /><span className="mt-1 block text-sm text-muted">12자 이상. 다른 사이트에서 쓰는 비밀번호는 쓰지 마세요.</span></label>
        <label className="block"><span className="label">비밀번호 확인</span><input className="field" name="again" type="password" required maxLength={72} autoComplete="new-password" /></label>
        <PrivacyNotice />
        <section aria-label="정보 처리 안내" className="rounded-md border border-line p-4 text-[15px]">
          <h2 className="font-bold">정보를 이렇게 다룹니다</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>로그인과 회원 관리를 위해 아이디, 암호화한 비밀번호, 가입·동의·마지막 로그인 시각을 저장합니다.</li>
            <li>계정과 기록은 Supabase에 저장하고, 탈퇴하면 지웁니다.</li>
            <li>AI 정리나 재분석을 쓰면 적은 글, 배경사건, 수정한 ABC와 선택 전략, 학생의 장애영역·학교급·의사소통 방식, 최근 기록의 기능이 Google Gemini로 전송됩니다. AI 보고서를 만들면 장애영역·학교급·월별 통계와 선택한 전략도 전송됩니다. 무료 서비스라 구글이 내용을 검토하거나 개선에 쓸 수 있습니다. 직접 작성하면 전송하지 않습니다.</li>
            <li>관리자는 회원 목록을 보고 계정을 중지하거나 삭제할 수 있습니다. 비밀번호를 재설정하면 그 계정의 기록도 볼 수 있습니다.</li>
          </ul>
        </section>
        <label className="flex cursor-pointer gap-3"><input type="checkbox" name="privacy" required className="mt-1 size-5 shrink-0 accent-brand" /><span>위 두 안내를 읽고 동의하며, 학생의 이름 등 누구인지 알 수 있는 개인정보를 입력하지 않겠습니다.</span></label>
        <label className="flex cursor-pointer gap-3"><input type="checkbox" name="adult" required className="mt-1 size-5 shrink-0 accent-brand" /><span>만 18세 이상이며, 학생이 아닌 교사나 교육 관계자입니다.</span></label>
        <p className="text-sm text-muted">이메일을 받지 않아 비밀번호를 스스로 찾을 수 없습니다. 잊으면 관리자에게 재설정을 요청하세요.</p>
        <ErrorBox message={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "가입하는 중…" : "가입하고 시작하기"}</button>
      </form>
      <p className="mt-5 text-center">이미 계정이 있나요? <Link href="/login" className="text-brand underline">로그인</Link></p>
    </div>
  );
}
