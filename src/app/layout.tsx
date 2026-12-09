import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { SelectionProvider } from "@/lib/selection";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "행동노트", template: "%s | 행동노트" },
  description: "특수교사를 위한 ABC 행동 기록과 월별 보고서",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="flex min-h-dvh flex-col font-sans leading-relaxed">
        <a href="#main" className="sr-only focus:not-sr-only focus:p-3">본문으로 건너뛰기</a>
        <SelectionProvider>
          <Nav />
          <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-9">{children}</main>
        </SelectionProvider>
        <footer className="no-print border-t border-line px-4 py-5 text-center text-sm text-muted">
          교사 전용 · 학생의 이름 등 개인정보를 입력하지 마세요 · 분석은 가설이며 진단이나 전문가 평가를 대신하지 않습니다.
        </footer>
      </body>
    </html>
  );
}
