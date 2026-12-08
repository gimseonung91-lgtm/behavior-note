import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { check, readsEnv, scanCommit, scanText } from "../.claude/skills/behavior-note-guard/scripts/guard.mjs";

const script = path.resolve(".claude/skills/behavior-note-guard/scripts/guard.mjs");
// 모두 지어낸 값이다. 검사에 걸리지 않도록 나누어 적는다.
const fakeKey = "AI" + "za" + "x".repeat(35);
const fakeSecret = "sb_" + "secret_" + "x".repeat(24);
const run = (input: string) => spawnSync(process.execPath, [script], { input, encoding: "utf8" });
const pre = (tool_name: string, tool_input: object) => check({ hook_event_name: "PreToolUse", tool_name, tool_input: tool_input as Record<string, unknown> });

describe("훅: 키와 개인정보 검사", () => {
  it("키를 찾아도 값은 보여 주지 않는다", () => {
    const found = scanText("docs/a.md", `첫 줄\n${fakeKey} ${fakeSecret}`);
    expect(found).toEqual(["docs/a.md:2 구글 API 키", "docs/a.md:2 Supabase secret 키"]);
    expect(found.join()).not.toContain("xxxx");
  });
  it("공개 환경변수와 admin.ts 밖의 secret 키를 막는다", () => {
    expect(scanText("src/lib/a.ts", "process.env.NEXT_PUBLIC_KEY")).toHaveLength(1);
    expect(scanText("src/lib/a.ts", "process.env.SUPABASE_SECRET_KEY")).toHaveLength(1);
    expect(scanText("src/lib/server/admin.ts", "process.env.SUPABASE_SECRET_KEY")).toEqual([]);
    expect(scanText("README.md", "`NEXT_PUBLIC_`을 쓰지 않는다. SUPABASE_SECRET_KEY")).toEqual([]);
  });
  it("테스트의 지어낸 번호는 통과시키고 다른 곳의 번호는 막는다", () => {
    const phone = ["010", "1234", "5678"].join("-");
    expect(scanText("src/lib/sample.ts", phone)).toHaveLength(1);
    expect(scanText("tests/a.test.ts", phone)).toEqual([]);
  });
});

describe("훅: .env 보호", () => {
  it.each(["cat .env.local", "head -3 ./.env.local", "cd app && grep KEY .env", "Get-Content .env.local", "type C:\\앱\\.env.local", "cp .env.local /tmp/a", "source .env.local", "node x.js < .env.local", "cat .env*", "grep -E 'A|B' .env.local", "sort .env.local", "cut -d= -f2 .env", "diff .env.example .env.local", "echo \"$(cat .env.local)\"", "grep -rn KEY .", "grep -rn KEY", "if true; then cat .env.local; fi"])("막는다: %s", (c) => expect(readsEnv(c)).toBe(true));
  it.each(["cat .env.example", "cp .env.example .env.local", "git check-ignore .env.local", "ls -la .env.local", "npm run build", "grep -n env .gitignore", "cat src/lib/env.ts", "git ls-files | grep .env", "grep .env .gitignore", "grep -rn KEY src", "grep -rn KEY . --exclude='.env*'", "[ -f .env.local ] && echo ok", "git commit -m 'docs: .env.local 설명'", "cat > a.md <<'E'\ncat .env.local\nE"])("통과시킨다: %s", (c) => expect(readsEnv(c)).toBe(false));
  it("파일 도구로 여는 것도 막고, 예시 파일은 통과시킨다", () => {
    expect(pre("Read", { file_path: "C:\\대학원 과제\\behavior-note\\.env.local" })).toHaveLength(1);
    expect(pre("Read", { file_path: path.resolve(".env.example") })).toEqual([]);
    expect(pre("Grep", { pattern: "KEY", path: ".env.local" })).toHaveLength(1);
    expect(pre("Grep", { pattern: "KEY", glob: "**/.env*" })).toHaveLength(1);
    expect(pre("Grep", { pattern: ".env", glob: "*.ts" })).toEqual([]);
  });
});

describe("훅: 커밋 검사", () => {
  let dir = "";
  const git = (...args: string[]) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { encoding: "utf8", stdio: "pipe" });
  const write = (name: string, text: string) => writeFileSync(path.join(dir, name), text);
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "guard 시험 "));
    git("init", "-q");
    write("a.txt", "처음");
    write("old.pdf", "x");
    git("add", "-A");
    git("commit", "-qm", "init");
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  it("올릴 목록에 든 키는 파일에서 지워도 막는다", () => {
    write("a.txt", fakeKey);
    git("add", "a.txt");
    write("a.txt", "지움");
    expect(scanCommit("git commit -m x", dir)).toEqual(["a.txt:1 구글 API 키"]);
  });
  it("한 명령으로 추가하고 커밋할 때도 막는다", () => {
    write("새 파일.txt", fakeKey);
    expect(scanCommit("git add -A && git commit -m x", dir)).toEqual(["새 파일.txt:1 구글 API 키"]);
    expect(scanCommit("git commit -m x", dir)).toEqual([]); // 올리지 않을 파일은 보지 않는다
  });
  it("잘못 올린 문서를 지우는 커밋은 통과시킨다", () => {
    git("rm", "-q", "old.pdf");
    expect(scanCommit("git add -A && git commit -m x", dir)).toEqual([]);
  });
});

describe("훅: 실제 실행", () => {
  it("키가 든 글은 저장하기 전에 막는다(종료 코드 2)", () => {
    const r = run(JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: path.resolve("src/lib/a.ts"), content: `const k = "${fakeKey}"` } }));
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("src/lib/a.ts:1 구글 API 키");
    expect(r.stderr).not.toContain(fakeKey);
  });
  it("평범한 저장은 조용히 통과시킨다", () => {
    const r = run(JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: path.resolve("src/lib/stats.ts") } }));
    expect([r.status, r.stderr]).toEqual([0, ""]);
  });
  it("입력이 깨져도 작업을 막지 않고 알린다", () => expect(run("{깨짐").status).toBe(1));
  it("지금 저장소에는 걸리는 파일이 없다", () => {
    const r = spawnSync(process.execPath, [script, "--all"], { encoding: "utf8" });
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });
});
