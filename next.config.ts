import type { NextConfig } from "next";

/**
 * 화면은 이 앱의 파일만 불러오고 이 앱에만 요청한다. 나쁜 코드가 끼어들어도 자료를 밖으로 보내기 어렵게 하는 예비 방어다.
 * Next.js 가 화면을 켤 때 인라인 코드를 쓰므로 'unsafe-inline' 은 남겨 둔다. 'unsafe-eval' 은 개발 서버에만 필요하다.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
