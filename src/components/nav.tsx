"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/client";

const LINKS = [["/students", "학생"], ["/records/new", "기록하기"], ["/records", "기록 목록"], ["/reports", "월별 보고서"], ["/library", "중재 자료실"]] as const;

export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const inApp = /^\/(students|records|reports)/.test(path);
  const active = (href: string) => path === href || (href === "/records" && /^\/records\/(?!new)/.test(path));
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  };
  return (
    <header className="no-print border-b border-line bg-sheet">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 px-4">
        <Link href="/" className="py-3 text-xl font-bold text-brand">행동노트</Link>
        <nav aria-label="주 메뉴" className="order-3 flex w-full overflow-x-auto sm:order-none sm:w-auto">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={`whitespace-nowrap border-b-[3px] px-2 py-3 text-[15px] font-semibold sm:px-3 ${active(href) ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
        {inApp
          ? <button onClick={logout} className="ml-auto cursor-pointer py-3 text-sm text-muted underline">로그아웃</button>
          : path !== "/login" && <Link href="/students" className="ml-auto py-3 text-sm text-brand underline">앱 열기</Link>}
      </div>
    </header>
  );
}
