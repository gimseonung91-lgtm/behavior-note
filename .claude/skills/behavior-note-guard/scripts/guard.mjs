// 행동노트 훅. 키와 개인정보가 저장소에 들어가는 실수를 줄인다.
// - 실행 전(PreToolUse): .env 파일 접근, 키가 든 글 저장, 문제가 있는 커밋을 막는다.
// - 저장 후(PostToolUse): 저장된 파일 전체를 다시 검사해 Claude 에게 알린다.
// - 직접 실행: node guard.mjs --all 이면 저장소에 올라갈 파일을 모두 검사한다.
// 한계: 정해 둔 모양만 찾는다. 스크립트로 돌려 읽는 것까지 막지는 못한다.
// 찾은 값은 출력하지 않고 파일과 줄 번호만 알린다.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

const inSrc = (/** @type {string} */ f) => f.startsWith("src/");
/** @type {{ name: string, re: RegExp, on?: (file: string) => boolean }[]} */
const RULES = [
  { name: "구글 API 키", re: /AIza[\w-]{35}/ },
  { name: "Supabase secret 키", re: /sb_secret_[\w-]{20,}/ },
  { name: "JWT 형식의 키", re: /eyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{20,}/ },
  { name: "GitHub 토큰", re: /gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{50,}/ },
  { name: "브라우저에 공개되는 환경변수(NEXT_PUBLIC_)", re: /NEXT_PUBLIC_[A-Z]/, on: (f) => inSrc(f) || f.startsWith(".env") },
  { name: "admin.ts 밖에서 쓴 secret 키", re: /SUPABASE_SECRET_KEY/, on: (f) => inSrc(f) && f !== "src/lib/server/admin.ts" },
  // 테스트에는 차단을 확인하려고 지어낸 번호가 있다.
  { name: "주민등록번호 형식", re: /(?<!\d)\d{6}-[1-8]\d{6}(?!\d)/, on: (f) => !f.startsWith("tests/") },
  { name: "휴대전화 번호 형식", re: /(?<!\d)01[016789]-\d{3,4}-\d{4}(?!\d)/, on: (f) => !f.startsWith("tests/") },
];

/** 글에서 문제를 찾는다. 찾은 값은 돌려주지 않는다. @param {string} file @param {string} text */
export function scanText(file, text) {
  const rules = RULES.filter((r) => !r.on || r.on(file));
  return text.split("\n").flatMap((line, i) => rules.filter((r) => r.re.test(line)).map((r) => `${file}:${i + 1} ${r.name}`));
}

// ".env", ".env.local", ".env*" 는 막고 ".env.example" 은 허용한다.
const isEnvFile = (/** @type {string} */ p) => /^\.env(?!\.example$)(?:[.*?[].*)?$/i.test(p.split(/[\\/]/).pop() ?? "");
const hasEnvFile = (/** @type {string} */ word) => word.split(/[=<>@,{}():]/).some(isEnvFile);

// 파일 이름만 다루고 내용을 화면에 내보내지 않는 명령. 그 밖의 명령에 .env 를 주면 막는다.
const NAME_ONLY = new Set(["ls", "dir", "git", "echo", "printf", "test", "[", "[[", "rm", "touch", "stat", "cd", "mkdir", "chmod", "find", "node", "npm", "npx", "claude", "test-path", "get-childitem", "remove-item", "write-output"]);
const KEYWORDS = new Set(["if", "then", "else", "elif", "do", "while", "!", "sudo", "time", "command", "&"]);

/** 따옴표를 지키며 명령을 나눈다. @param {string} command @returns {string[][]} */
function splitCommand(command) {
  /** @type {string[][]} */
  const parts = [[]];
  let word = "", quote = "", started = false;
  const endWord = () => {
    if (started) parts[parts.length - 1].push(word);
    word = "";
    started = false;
  };
  for (const c of command) {
    if (quote) {
      if (c === quote) quote = "";
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      started = true;
    } else if (/[;|&\n]/.test(c)) {
      endWord();
      parts.push([]);
    } else if (/\s/.test(c)) endWord();
    else {
      word += c;
      started = true;
    }
  }
  endWord();
  return parts.filter((p) => p.length);
}

/** 명령이 .env 내용을 읽거나 옮기려는지 본다. @param {string} command @returns {boolean} */
export function readsEnv(command) {
  const text = command.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, "$3"); // 파일에 쓰는 본문은 명령이 아니다
  for (const m of text.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) if (readsEnv(m[1] ?? m[2])) return true;
  if (/(?<!<)<\s*["']?[^\s"'<]*\.env(?!\.example)(?![\w-])/i.test(text)) return true;
  return splitCommand(text).some((words) => {
    while (words.length && (KEYWORDS.has(words[0]) || /^\w+=/.test(words[0]))) words.shift();
    const name = (words.shift() ?? "").replace(/^\(+/, "").split(/[\\/]/).pop()?.replace(/\.exe$/i, "").toLowerCase() ?? "";
    if (!name || NAME_ONLY.has(name)) return false;
    if (/^(?:cp|copy|copy-item)$/.test(name) && words.some((w) => /\.env\.example$/i.test(w))) return false;
    if (/^(?:e?grep|rg)$/.test(name)) {
      const options = words.filter((w) => w.startsWith("-"));
      const rest = words.filter((w) => !w.startsWith("-"));
      const files = options.some((o) => /^-[a-z]*[ef]$/i.test(o) && !/^-[a-z]*E$/.test(o)) ? rest : rest.slice(1); // 첫 낱말은 검색어
      const recursive = name !== "rg" && options.some((o) => /^-[a-z]*r/i.test(o) || o === "--recursive");
      const limited = options.some((o) => /^--(?:exclude=\.env|include=)/.test(o));
      return files.some(hasEnvFile) || (recursive && !limited && (!files.length || files.some((f) => /^\.[\\/]?$/.test(f))));
    }
    return words.some(hasEnvFile);
  });
}

const git = (/** @type {string} */ root, /** @type {string[]} */ ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 50_000_000, stdio: ["ignore", "pipe", "ignore"] });
const names = (/** @type {string} */ out) => out.split("\0").filter(Boolean);

/** @param {string[]} files @param {(file: string) => string} read */
function scanFiles(files, read) {
  return files.flatMap((file) => {
    if (isEnvFile(file)) return [`${file} 환경변수 파일은 올리지 않는다`];
    if (/\.(?:pdf|docx?|hwpx?)$/i.test(file)) return [`${file} 문서 원본은 올리지 않는다`];
    if (/\.(?:png|jpe?g|ico|webp|woff2?)$/i.test(file)) return [];
    try {
      return scanText(file, read(file));
    } catch {
      return []; // 그사이 지워진 파일
    }
  });
}
const fromDisk = (/** @type {string} */ root) => (/** @type {string} */ file) => readFileSync(path.join(root, file), "utf8");

/** 커밋될 내용을 검사한다. 지우는 파일은 보지 않는다. @param {string} command @param {string} [root] */
export function scanCommit(command, root = ROOT) {
  const staged = names(git(root, "diff", "--cached", "--name-only", "--diff-filter=d", "-z"));
  const found = scanFiles(staged, (f) => git(root, "show", `:${f}`));
  // "git add … && git commit" 이나 "commit -a" 는 아직 올릴 목록에 없는 변경도 커밋한다.
  const adds = /\bgit\b[^;&|\n]*\sadd\s/.test(command);
  const later = adds || /\scommit\s[^;&|\n]*(?:\s|^)?-(?:[a-z]*a[a-z]*\b|-all\b)/.test(command) ? names(git(root, "diff", "--name-only", "--diff-filter=d", "-z")) : [];
  const fresh = adds ? names(git(root, "ls-files", "-o", "--exclude-standard", "-z")) : [];
  return [...new Set([...found, ...scanFiles([...later, ...fresh], fromDisk(root))])];
}

/** 저장소 안 파일이면 "src/..." 모양의 경로를, 밖이면 null 을 준다. @param {string} file */
function repoPath(file) {
  const rel = path.relative(ROOT, path.resolve(ROOT, file)).replaceAll("\\", "/");
  return rel.startsWith("..") || path.isAbsolute(rel) ? null : rel;
}

/** @param {{ hook_event_name?: string, tool_name?: string, tool_input?: Record<string, unknown> }} event */
export function check({ hook_event_name: when, tool_name: tool, tool_input: input = {} }) {
  const str = (/** @type {string} */ k) => (typeof input[k] === "string" ? /** @type {string} */ (input[k]) : "");
  const target = str("file_path") || str("path");
  if (when === "PostToolUse") {
    const rel = repoPath(target);
    return rel ? scanFiles([rel], fromDisk(ROOT)) : [];
  }
  if (tool === "Bash" || tool === "PowerShell") {
    const command = str("command");
    if (readsEnv(command)) return [".env 파일에는 실제 키가 있어 읽거나 옮기지 않는다. 값이 필요하면 사용자에게 직접 확인을 부탁한다. 저장소 전체 검색은 git grep 을 쓴다."];
    return /\bgit\b[^;&|\n]*\scommit\b/.test(command) ? scanCommit(command) : [];
  }
  if ((target && isEnvFile(target)) || hasEnvFile(str("glob"))) return [".env 파일에는 실제 키가 있어 열거나 고치지 않는다. 사용자가 직접 고친다."];
  const rel = repoPath(target);
  return rel && (tool === "Edit" || tool === "Write") ? scanText(rel, str("content") || str("new_string")) : [];
}

/** @param {string[]} problems */
function finish(problems) {
  if (!problems.length) return;
  console.error(`[행동노트 훅] ${problems.length}건을 찾았습니다.\n- ${problems.slice(0, 20).join("\n- ")}`);
  process.exitCode = 2; // 실행 전이면 막고, 저장 후면 Claude 에게 알린다.
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  if (process.argv.includes("--all")) {
    const files = names(git(ROOT, "ls-files", "-co", "--exclude-standard", "-z"));
    finish(scanFiles(files, fromDisk(ROOT)));
    if (!process.exitCode) console.log(`파일 ${files.length}개에서 문제를 찾지 못했습니다.`);
  } else {
    let event;
    try {
      event = JSON.parse(readFileSync(0, "utf8"));
    } catch {
      console.error("[행동노트 훅] 입력을 읽지 못해 검사하지 못했습니다.");
      process.exitCode = 1; // 작업은 막지 않고 알리기만 한다.
    }
    if (event) finish(check(event));
  }
}
