import type { PGlite, Transaction } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { createDb } from "./db-setup.mts";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
let db: PGlite;
let studentA: string;
let recordA: string;

const as = <T>(user: string | null, fn: (tx: Transaction) => Promise<T>) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user }) : ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return fn(tx);
  });

const record = (student_id: string) => ({ student_id, occurred_at: "2026-12-07T01:00:00Z", place: "교실", raw_text: "", setting_event: "", antecedent: "학습지", behavior: "소리", consequence: "치움", frequency: 2, duration_min: null, intensity: 1 });
const analysis = { source: "manual", ai_draft: null, function: "escape", confidence: "low", rationale: "", replacement_behaviors: [{ behavior: "요청", how: "" }], strategy_ids: ["choice", "fct"], strategy_recommendations: [{ strategy_id: "fct", recommendation: "학습 시작 전에 쉬고 싶다는 카드를 준비합니다." }], needs_check: [], teacher_note: "" };
const save = (user: string, id: string | null, student: string, a: object = analysis) =>
  as(user, async (tx) => (await tx.query<{ id: string | null }>("select public.save_record($1, $2, $3) as id", [id, record(student), a])).rows[0].id);

beforeAll(async () => {
  db = await createDb();
  await db.query("insert into auth.users (id) values ($1), ($2)", [A, B]);
  studentA = await as(A, async (tx) => (await tx.query<{ id: string }>("insert into students (alias, disability, school_level, communication) values ('별님', 'asd', 'elementary', 'aac') returning id")).rows[0].id);
  recordA = (await save(A, null, studentA))!;
});

describe("RLS 와 저장 함수", () => {
  it("본인은 기록과 분석을 함께 읽는다", async () => {
    const { rows } = await as(A, (tx) => tx.query("select alias, function, strategy_ids, strategy_recommendations, ai_draft from record_details"));
    expect(rows).toEqual([{ alias: "별님", function: "escape", strategy_ids: ["choice", "fct"], strategy_recommendations: [{ strategy_id: "fct", recommendation: "학습 시작 전에 쉬고 싶다는 카드를 준비합니다." }], ai_draft: null }]);
  });
  it("다른 교사는 읽거나 고치거나 지울 수 없다", async () => {
    for (const t of ["students", "abc_records", "analyses", "record_details"])
      expect((await as(B, (tx) => tx.query(`select * from ${t}`))).rows).toHaveLength(0);
    expect(await save(B, recordA, studentA).catch(() => null)).toBeNull();
    expect((await as(B, (tx) => tx.query("delete from students returning id"))).rows).toHaveLength(0);
  });
  it("다른 교사의 학생에게 기록을 붙일 수 없다", async () => {
    await expect(save(B, null, studentA)).rejects.toThrow();
  });
  it("로그인하지 않으면 접근이 거부된다", async () => {
    for (const t of ["students", "record_details", "ai_usage"]) await expect(as(null, (tx) => tx.query(`select * from ${t}`))).rejects.toThrow(/permission denied/);
    await expect(as(null, (tx) => tx.query("select consume_ai_quota()"))).rejects.toThrow(/permission denied/);
  });
  it("AI 초안은 바꿀 수 없고 지울 수만 있다", async () => {
    const id = (await save(A, null, studentA, { ...analysis, source: "ai", ai_draft: { function: "attention" } }))!;
    const read = async () => (await as(A, (tx) => tx.query("select source, ai_draft, function from analyses where record_id = $1", [id]))).rows;
    expect(await save(A, id, studentA, { ...analysis, function: "tangible", ai_draft: { function: "tangible" } })).toBe(id);
    expect(await read()).toEqual([{ source: "ai", ai_draft: { function: "attention" }, function: "tangible" }]);
    await save(A, id, studentA, { ...analysis, ai_draft: null });
    expect(await read()).toEqual([{ source: "ai", ai_draft: null, function: "escape" }]);
  });
  it("새 전략 조언은 저장하고 수정 시 최신 값으로 교체한다", async () => {
    const id = (await save(A, null, studentA))!;
    const first = await as(A, (tx) => tx.query("select strategy_recommendations from record_details where id = $1", [id]));
    expect(first.rows).toEqual([{ strategy_recommendations: analysis.strategy_recommendations }]);
    await save(A, id, studentA, { ...analysis, strategy_recommendations: [{ strategy_id: "choice", recommendation: "두 가지 과제 순서를 먼저 고르게 합니다." }] });
    const updated = await as(A, (tx) => tx.query("select strategy_recommendations from record_details where id = $1", [id]));
    expect(updated.rows).toEqual([{ strategy_recommendations: [{ strategy_id: "choice", recommendation: "두 가지 과제 순서를 먼저 고르게 합니다." }] }]);
  });
  it("직접 작성한 기록을 AI로 다시 분석하면 출처가 갱신되고 첫 AI 초안을 보존한다", async () => {
    const id = (await save(A, null, studentA))!;
    const firstDraft = { function: "escape", rationale: "첫 가설" };
    await save(A, id, studentA, { ...analysis, source: "ai", ai_draft: firstDraft });
    await save(A, id, studentA, { ...analysis, source: "ai", ai_draft: { function: "tangible", rationale: "다시 분석한 가설" } });
    const { rows } = await as(A, (tx) => tx.query("select source, ai_draft from record_details where id = $1", [id]));
    expect(rows).toEqual([{ source: "ai", ai_draft: firstDraft }]);
  });
  it("분석이 잘못되면 기록도 저장되지 않는다", async () => {
    const count = async () => (await db.query<{ n: number }>("select count(*)::int n from abc_records")).rows[0].n;
    const before = await count();
    await expect(save(A, null, studentA, { ...analysis, function: "wrong" })).rejects.toThrow();
    expect(await count()).toBe(before);
  });
  it("AI 한도는 30회까지이고 사용자가 직접 되돌릴 수 없다", async () => {
    const results: boolean[] = [];
    for (let i = 0; i < 32; i++) results.push(await as(A, async (tx) => (await tx.query<{ ok: boolean }>("select consume_ai_quota() ok")).rows[0].ok));
    expect(results.filter(Boolean)).toHaveLength(30);
    expect(results.slice(30)).toEqual([false, false]);
    await expect(as(A, (tx) => tx.query("update ai_usage set calls = 0"))).rejects.toThrow(/permission denied/);
  });
  it("욕구 관찰 답은 15개의 0~3 값만, 추론한 칸은 정해진 이름만 저장한다", async () => {
    const insert = (answers: string) => as(A, (tx) => tx.query(`insert into students (alias, disability, school_level, communication, needs_answers) values ('욕구${answers.length}', 'asd', 'elementary', 'aac', '${answers}')`));
    await expect(insert(`{${Array(15).fill(2).join(",")}}`)).resolves.toBeTruthy();
    await expect(insert("{1,2,3}")).rejects.toThrow();
    await expect(insert(`{null,null,${Array(13).fill(1).join(",")}}`)).resolves.toBeTruthy(); // 일부만 답한 상태
    await expect(insert(`{null,${Array(13).fill(1).join(",")},5}`)).rejects.toThrow();
    await expect(insert(`{${Array(14).fill(1).join(",")},4}`)).rejects.toThrow();
    await expect(save(A, null, studentA, { ...analysis, inferred_fields: ["frequency"] })).rejects.toThrow();
    const id = (await save(A, null, studentA, { ...analysis, inferred_fields: ["consequence"], need_guidance: { needs: ["fun"], guidance: "게임처럼 시작합니다.", personalized: true } }))!;
    const { rows } = await as(A, (tx) => tx.query("select inferred_fields, need_guidance from record_details where id = $1", [id]));
    expect(rows).toEqual([{ inferred_fields: ["consequence"], need_guidance: { needs: ["fun"], guidance: "게임처럼 시작합니다.", personalized: true } }]);
  });
  it("수반장애는 정해진 값만, 주장애와 다른 값만 저장한다", async () => {
    let n = 0;
    const insert = (co: string) => as(A, (tx) => tx.query("insert into students (alias, disability, school_level, communication, co_disabilities) values ($1, 'asd', 'elementary', 'aac', $2)", [`수반${n++}`, co]));
    await expect(insert("{id,ebd,adhd}")).resolves.toBeTruthy();
    await expect(insert("{asd}")).rejects.toThrow();
    await expect(insert("{deaf}")).rejects.toThrow();
  });
  it("학생을 지우면 기록·분석도 함께 지워진다", async () => {
    await as(A, (tx) => tx.query("delete from students"));
    expect((await db.query("select 1 from abc_records union all select 1 from analyses")).rows).toHaveLength(0);
  });
});
