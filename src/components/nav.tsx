"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api, reopen } from "@/lib/client";

const LINKS = [["/students", "학생"], ["/records/new", "기록하기"], ["/records", "기록 목록"], ["/reports", "월별 보고서"], ["/library", "중재 자료실"]] as const;

export function Nav() {
  const path = usePathname();
  const inApp = /^\/(students|records|reports|admin|account)/.test(path);
  const active = (href: string) => path === href || (href === "/records" && /^\/records\/(?!new)/.test(path));
  const [{ admin, shared }, setMe] = useState({ admin: false, shared: false });
  useEffect(() => {
    if (!inApp) return;
    let alive = true;
    api<{ admin: boolean; shared: boolean; mustChange: boolean }>("/api/me").then((me) => alive && setMe({ admin: me.admin && !me.mustChange, shared: me.shared }), () => alive && setMe({ admin: false, shared: false }));
    return () => { alive = false; };
  }, [inApp]);
  // 메뉴를 숨기는 것은 편의일 뿐이고, 권한은 서버가 확인한다.
  const links = inApp && admin ? [...LINKS, ["/admin", "관리자 콘솔"] as const] : LINKS;
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => null);
    reopen("/login");
  };
  return (
    <header className="no-print border-b border-line bg-sheet">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 px-4">
        <Link href="/" className="py-3 text-xl font-bold text-brand">행동노트</Link>
        <nav aria-label="주 메뉴" className="order-3 flex w-full overflow-x-auto sm:order-none sm:w-auto">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={`whitespace-nowrap border-b-[3px] px-2 py-3 text-[15px] font-semibold sm:px-3 ${active(href) ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
        {inApp
          ? <div className="ml-auto flex gap-4 text-sm text-muted"><Link href="/account" className="py-3 underline">내 계정</Link><button onClick={logout} className="cursor-pointer py-3 underline">로그아웃</button></div>
          : path !== "/login" && path !== "/signup" && <Link href="/students" className="ml-auto py-3 text-sm text-brand underline">앱 열기</Link>}
      </div>
      {inApp && shared && <p role="note" className="bg-beh-soft px-4 py-2 text-center text-[15px]"><strong>여러 사람이 함께 쓰는 계정입니다.</strong> 적은 내용을 다른 사람이 보고 고치거나 지울 수 있으니, 이 계정에는 지어낸 사례만 적으세요.</p>}
    </header>
  );
}
