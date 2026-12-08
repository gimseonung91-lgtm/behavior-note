import path from "node:path";
import { defineConfig } from "vitest/config";

const local = "http://localhost:54400"; // tests/global-setup.mts 가 켜는 대역 서버. 실제 서비스에는 연결하지 않는다.

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/empty.ts") } },
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: "tests/only-local.ts",
    globalSetup: "tests/global-setup.mts",
    env: { SUPABASE_URL: local, SUPABASE_ANON_KEY: "local-anon", SUPABASE_SECRET_KEY: "local-secret", GEMINI_API_KEY: "local-only", GOOGLE_GEMINI_BASE_URL: local },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: { include: ["src/**/*.{ts,tsx}"], reporter: ["text"], thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 } },
  },
});
