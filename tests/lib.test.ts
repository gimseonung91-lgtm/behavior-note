import { describe, expect, it } from "vitest";
import { coreTeaching, DEFAULT_REPLACEMENTS, hasHealthClue, inferenceNote, needsSafetyNotice, refineDraft, replacementsFor, suggestStrategies, withInferenceNote } from "@/lib/analysis";
import { FUNCTION_KEYS, type FunctionKey } from "@/lib/constants";
import { flagsOf, generatePassword, signupSchema, toEmail, toLoginId } from "@/lib/accounts";
import { signupLimit } from "@/lib/server/attempts";
import { checkSupabaseEnv } from "@/lib/env";
import { SAMPLE_STUDENTS } from "@/lib/sample";
import { SOURCES } from "@/lib/knowledge/sources";
import { DISABILITY_GUIDES, STRATEGIES, strategiesFor } from "@/lib/knowledge/strategies";
import { COMPLEX_GUIDE, disabilityText, normalizeCo, PAIR_GUIDES, SECONDARY_ADJUSTMENTS, supportPlan } from "@/lib/knowledge/comorbidity";
import { replacementNote, templateNarrative } from "@/lib/narrative";
import { checkPrivacy, maskAliases } from "@/lib/privacy";
import { aiDraftSchema, replacementSchema, studentSchema, type AiDraft } from "@/lib/schemas";
import { answeredCount, HEALTH_FIRST, NEED_ITEMS, NEED_KEYS, NEEDS, needProfile, needSummary, templateNeedGuidance, type NeedKey } from "@/lib/knowledge/needs";
import { computeStats, isStale, type MonthlyStats, type StatRecord } from "@/lib/stats";
import { localInputToIso, monthRange, schoolDayBefore, shiftMonth, toKst } from "@/lib/time";

describe("개인정보 점검", () => {
  it.each(["010-1234-5678", "010 1234 5678", "01012345678", "０１０１２３４５６７８", "02-123-4567"])("전화번호 %s 차단", (v) => {
    expect(checkPrivacy(`보호자 ${v} 통화`).blocked).toContain("전화번호");
  });
  it.each(["150101-3123456", "1501013123456", "150101 4123456"])("주민등록번호 %s 차단", (v) => {
    expect(checkPrivacy(v).blocked).toContain("주민등록번호");
  });
  it("이메일 차단", () => expect(checkPrivacy("a.b@school.kr").blocked).toEqual(["이메일"]));
  it.each(["김철수 학생이 소리를 질렀다", "박서준이가 책상을 밀었다", "김민수가 책상을 쳤다", "김민수는 앉아 있었다", "친구 이서연을 밀었다", "최지우와 다투었다", "김지후가 밀었다", "김대현이 울었다", "김윤하는 앉아 있었다", "가온초등학교 교실에서 울었다"])("이름 의심 경고: %s", (v) => {
    expect(checkPrivacy(v).nameSuspects).toHaveLength(1);
  });
  it.each(["수학 시간에 학습지를 주자 10분 동안 소리를 질렀다", "담임 선생님이 다가가자 멈췄다", "2026-12-07 10:30 교실에서 3회 때림", "고학년 학생과 부딪힘", "지우개를 던지고 장난감을 잡아당겼다", "도서관을 지나서 화장실로 갔다", "정리하는 시간에 기다리는 것을 어려워했다", "이유는 알 수 없으나 소리를 질렀다"])("평범한 문장은 통과: %s", (v) => {
    expect(checkPrivacy(v)).toEqual({ blocked: [], nameSuspects: [] });
  });
  it("예시 기록과 전략 문구에는 경고가 뜨지 않는다", () => {
    const texts = [...SAMPLE_STUDENTS.flatMap((s) => [s.alias, ...s.records.flatMap((r) => [r.raw, r.se, r.a, r.b, r.c, r.why, ...r.alt])]), ...Object.values(STRATEGIES).flatMap((s) => [s.title, s.how])];
    expect(checkPrivacy(...texts)).toEqual({ blocked: [], nameSuspects: [] });
  });
  it("별칭을 가린다", () => expect(maskAliases("별님이 울었다. 별님은 앉았다", "별님")).toBe("학생이 울었다. 학생은 앉았다"));
  it("낱말 중간이나 띄어 쓴 다른 말은 바꾸지 않는다", () => expect(maskAliases("교사 자리로 갔다", "별님", ["사자"])).toBe("교사 자리로 갔다"));
  it("줄여 쓴 별칭과 다른 학생의 별칭도 가린다", () => expect(maskAliases("구름이가 바다를 밀었다. 예시 구름은 앉았다", "예시-구름", ["예시-바다"])).toBe("학생이가 또래를 밀었다. 학생은 앉았다"));
});

describe("계정", () => {
  const signup = { login: "bluesky7", password: "long-enough-pass", privacy: true, adult: true };
  it("아이디와 내부 이메일을 서로 바꾼다", () => {
    expect(toLoginId(toEmail("Teacher01 "))).toBe("teacher01");
    expect(toEmail("a@school.example")).toBe("a@school.example");
  });
  it.each(["김민수", "abc", "1teacher", "teacher 01", "a@b.com", "t01012345678", "kim900101", "admin01", "x".repeat(21)])("잘못된 아이디 거부: %s", (login) => expect(signupSchema.safeParse({ ...signup, login }).success).toBe(false));
  it("동의하지 않거나 비밀번호가 약하면 가입할 수 없다", () => {
    expect(signupSchema.safeParse(signup).success).toBe(true);
    for (const bad of [{ privacy: false }, { adult: false }, { password: "short" }, { password: "my-bluesky7-pass" }]) expect(signupSchema.safeParse({ ...signup, ...bad }).success).toBe(false);
  });
  it("같은 접속지의 가입 시도는 한 시간에 20번까지", () => {
    const from = (ip: string) => new Request("http://localhost", { headers: { "x-real-ip": ip } });
    for (let i = 0; i < 20; i++) signupLimit(from("192.0.2.1"));
    expect(() => signupLimit(from("192.0.2.1"))).toThrow("가입 시도가 많았습니다");
    expect(() => signupLimit(from("192.0.2.2"))).not.toThrow();
  });
  it("비밀번호는 길고 매번 다르다", () => {
    const made = new Set(Array.from({ length: 500 }, () => generatePassword()));
    expect(made.size).toBe(500);
    for (const p of made) expect(p).toMatch(/^[a-zA-Z2-9]{16}$/);
  });
  it("권한은 본인이 고칠 수 있는 user_metadata 에서 읽지 않는다", () => {
    const forged = { app_metadata: {}, user_metadata: { role: "admin" } };
    expect(flagsOf(forged).admin).toBe(false);
  });
});

describe("연결 설정", () => {
  const ID = "abcdefghijklmnopqrst";
  const good = `https://${ID}.supabase.co`;
  const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role }))}.x`;
  it.each([` ${good}/rest/v1/ `, `"${good}"`, `SUPABASE_URL=${good}`, `${ID}.supabase.co`, ID, `https://supabase.com/dashboard/project/${ID}/settings/api`])("흔한 붙여 넣기 실수를 바로잡는다: %s", (url) => expect(checkSupabaseEnv(url, " k ")).toEqual({ url: good, key: "k" }));
  it.each([
    [undefined, "k", "비어"], ["", "k", "비어"], ["sb_publishable_abc", "k", "키가"], [jwt("anon"), "k", "키가"], ["postgresql://u:pw@db.example/x", "k", "직접 연결용"],
    ["my-project", "k", "https://"], ["https://behavior-note.vercel.app", "k", ".supabase.co"],
    [good, "", "SUPABASE_ANON_KEY"], [good, "sb_secret_abc", "secret"], [good, jwt("service_role"), "secret"],
  ])("잘못된 설정의 이유를 값 없이 알린다: %s / %s", (url, key, hint) => {
    const { problem } = checkSupabaseEnv(url, key);
    expect(problem).toContain(hint);
    for (const v of [url, key]) if (v && v.length > 5) expect(problem).not.toContain(v);
  });
  it("anon 키는 그대로 받는다", () => expect(checkSupabaseEnv(good, jwt("anon")).problem).toBeUndefined());
});

describe("한국 시간", () => {
  it("예시 날짜가 주말이면 금요일로 옮긴다", () => {
    const monday = new Date("2026-12-07T03:00:00Z");
    expect([1, 2, 3, 4].map((n) => schoolDayBefore(n, monday))).toEqual(["2026-12-04", "2026-12-04", "2026-12-04", "2026-12-03"]);
  });
  it("월말 자정 경계를 한국 날짜로 나눈다", () => {
    expect(toKst("2026-11-30T14:59:00Z").month).toBe("2026-11");
    expect(toKst("2026-11-30T15:00:00Z").month).toBe("2026-12");
    expect(monthRange("2026-12")).toEqual({ from: "2026-11-30T15:00:00.000Z", to: "2026-12-31T15:00:00.000Z" });
  });
  it("연도를 넘어 달을 옮긴다", () => expect(shiftMonth("2026-01", -1)).toBe("2025-12"));
  it("입력값을 한국 시간으로 읽는다", () => expect(localInputToIso("2026-12-07T09:00")).toBe("2026-12-07T00:00:00.000Z"));
});

const rec = (o: Partial<StatRecord>): StatRecord => ({ occurred_at: "2026-12-07T01:00:00Z", place: "교실", frequency: 1, intensity: 1, duration_min: null, function: "escape", strategy_ids: [], ...o });

describe("월별 통계", () => {
  it("기록이 없어도 계산된다", () => {
    const s = computeStats([], []);
    expect(s).toMatchObject({ records: 0, incidents: 0, avgIntensity: null, avgDuration: null });
    expect(templateNarrative("2026-12", s)).toContain("기록이 없습니다");
  });
  it("횟수를 기준으로 합산한다", () => {
    const s = computeStats([rec({ frequency: 3, duration_min: 4 }), rec({ occurred_at: "2026-12-31T14:59:00Z", frequency: 2, place: "", function: "attention", intensity: 2 })], [rec({ frequency: 7 })]);
    expect(s).toMatchObject({ records: 2, incidents: 5, prevIncidents: 7, activeDays: 2, avgIntensity: 1.5, avgDuration: 4 });
    expect(s.byFunction).toMatchObject({ escape: 3, attention: 2 });
    for (const rows of [s.byTime, s.byWeekday, s.byWeek, s.byPlace]) expect(rows.reduce((a, r) => a + r.count, 0)).toBe(5);
    const text = templateNarrative("2026-12", s);
    expect(text).toContain("지난달 7회보다 2회 줄었습니다");
    expect(text).toContain("경향으로 보기 어렵습니다");
    const sick = computeStats([rec({ setting_event: "배가 아프다고 함", strategy_ids: ["dra", "fct"] })], []);
    expect(templateNarrative("2026-12", sick)).toContain("건강 상태 먼저 확인하기");
    expect(templateNarrative("2026-12", sick)).not.toContain("DRA");
  });
});

const draft: AiDraft = { setting_event: "", antecedent: "학습지를 줌", behavior: "소리 지름", consequence: "학습지를 치움", place: "", frequency: 1, duration_min: null, intensity: 1, function: "escape", confidence: "high", rationale: "", replacement_behaviors: [{ behavior: "도움 요청", how: "" }], strategy_ids: ["choice", "matched", "made-up"], strategy_guidance: [], needs_check: [], inferred_fields: [], need_guidance: "", evidence: { antecedent: "학습지를 줌", behavior: "소리 지름", consequence: "학습지를 치움" } };

const five = Array<FunctionKey>(5).fill("escape");

describe("AI 초안 보정", () => {
  it("없는 전략과 기능에 맞지 않는 전략을 빼고, 기능에 맞는 대체행동 교수를 남긴다", () => expect(refineDraft(draft, five).strategy_ids).toEqual(["choice", "fct"]));
  it("유효한 전략이 없으면 기본 전략을 채운다", () => expect(refineDraft({ ...draft, strategy_ids: ["x"] }, five).strategy_ids.length).toBeGreaterThan(0));
  it("기록이 적으면 확신 수준을 낮춘다", () => {
    expect(refineDraft(draft, five).confidence).toBe("high");
    expect(refineDraft(draft, ["escape", "escape", "unclear", "attention"]).confidence).toBe("medium");
    expect(refineDraft({ ...draft, consequence: " " }, five).confidence).toBe("low");
  });
  it.each(["자기 머리를 때림", "또래 얼굴을 주먹으로 침", "의자를 던짐", "발로 참", "친구 팔을 물었다", "머리를 벽에 박음", "손등을 꼬집음", "할퀴었다", "목을 졸랐다", "친구를 밀었다", "밀어 넘어뜨림", "얼굴을 쳤다", "이마를 벽에 찧음"])("위험 행동은 규칙으로도 잡는다: %s", (behavior) => {
    expect(needsSafetyNotice({ behavior, intensity: 1 })).toBe(true);
  });
  it("후속결과에 적은 부상도 잡고, 평범한 행동은 잡지 않는다", () => {
    expect(needsSafetyNotice({ behavior: "밀어냄", consequence: "또래가 다침", intensity: 1 })).toBe(true);
    for (const behavior of ["자리에 앉지 않음", "교사에게 여러 번 물음", "연필을 바닥에 떨어뜨림", "손바닥으로 책상을 침", "공책을 밀었다"]) expect(needsSafetyNotice({ behavior, intensity: 1 })).toBe(false);
  });
  it.each(["귀를 만지며 움", "배가 아프다고 함", "약이 바뀜", "전날 잠을 적게 잠", "밤에 거의 못 잤다"])("건강 단서가 있으면 건강 확인을 먼저 추천한다: %s", (setting_event) => {
    expect(hasHealthClue({ behavior: "울음", setting_event })).toBe(true);
    const ids = refineDraft({ ...draft, setting_event, strategy_ids: ["dra", "choice"] }, five).strategy_ids;
    expect(ids).toEqual(["health", "choice", "fct"]);
  });
  it("건강 단서가 없으면 추천을 바꾸지 않는다", () => {
    expect(hasHealthClue({ behavior: "두 손으로 귀를 막음" })).toBe(false);
    expect(suggestStrategies("escape", ["dra"], false)).toEqual(["dra"]);
  });
  it("교사가 고른 전략은 기능에 맞는 ID만 남기고 전략마다 상황 조언을 연결한다", () => {
    const guided = {
      ...draft,
      strategy_ids: ["choice", "fct", "matched", "unknown"],
      strategy_guidance: [
        { strategy_id: "choice", recommendation: "받아쓰기 전에 두 가지 시작 방법을 제시합니다." },
        { strategy_id: "fct", recommendation: "쉬고 싶다는 카드를 책상 위에 준비합니다." },
        { strategy_id: "unknown", recommendation: "허용되지 않은 전략입니다." },
      ],
    };
    const result = refineDraft(guided as AiDraft, five, "", ["fct", "choice"]);
    expect(result.strategy_ids).toEqual(["fct", "choice"]);
    expect(result).toMatchObject({ strategy_guidance: [
      { strategy_id: "fct", recommendation: "쉬고 싶다는 카드를 책상 위에 준비합니다." },
      { strategy_id: "choice", recommendation: "받아쓰기 전에 두 가지 시작 방법을 제시합니다." },
    ] });
  });
  it("교사 선택이 추론한 기능과 하나도 맞지 않으면 기본 추천 전략으로 되돌아간다", () => {
    const result = refineDraft({ ...draft, strategy_ids: ["choice"] }, [], "", ["observe", "health"]);
    expect(result.strategy_ids).toEqual(["choice"]);
  });
  it("AI가 특정 전략 조언을 빠뜨리면 기본 안내로 표시하고 교사 확인을 요청한다", () => {
    const result = refineDraft({ ...draft, strategy_ids: ["choice"], strategy_guidance: [] }, [], "");
    expect(result.strategy_guidance[0]).toMatchObject({ strategy_id: "choice", personalized: false });
    expect(result.needs_check.some((x) => x.includes("기본 안내가 현재 상황에 맞는지"))).toBe(true);
  });
  it("교사가 직접 고른 건강 확인 전략은 안전 단서가 없어도 기능 가설이 보류일 때 유지한다", () => {
    const result = refineDraft({ ...draft, function: "unclear", strategy_ids: ["health"] }, [], "", ["health"]);
    expect(result.strategy_ids).toEqual(["health"]);
  });
});

describe("적지 않은 칸의 추론", () => {
  it("AI 가 추론했다고 밝힌 칸 가운데 값이 있는 칸만 남긴다", () => {
    const result = refineDraft({ ...draft, place: "교실", inferred_fields: ["consequence", "place", "duration_min", "setting_event"] }, five);
    expect(result.inferred_fields).toEqual(["consequence", "place"]);
  });
  it("교사가 이미 적어 보낸 칸은 추론으로 표시하지 않는다", () => {
    const result = refineDraft({ ...draft, inferred_fields: ["antecedent", "consequence"] }, five, "", undefined, { provided: { antecedent: "학습지를 줌", consequence: "" } });
    expect(result.inferred_fields).toEqual(["consequence"]);
  });
  it("A·B·C 를 추론해 채웠으면 확신 수준을 낮추고, 장소만 추론했으면 그대로 둔다", () => {
    expect(refineDraft({ ...draft, inferred_fields: ["consequence"] }, five).confidence).toBe("low");
    expect(refineDraft({ ...draft, inferred_fields: ["behavior"] }, five).confidence).toBe("low");
    expect(refineDraft({ ...draft, place: "교실", inferred_fields: ["place"] }, five).confidence).toBe("high");
  });
  it("예전 초안처럼 inferred_fields 가 없어도 저장 형식으로 읽힌다", () => {
    const { inferred_fields, need_guidance, ...old } = draft;
    void inferred_fields; void need_guidance;
    expect(aiDraftSchema.parse(old)).toMatchObject({ inferred_fields: [], need_guidance: "" });
  });
});

describe("추론 표시를 AI 신고에만 맡기지 않음 (검토 반영)", () => {
  const src = "학습지를 줌. 소리 지름.";
  it("AI 가 추론하지 않았다고 해도 근거 구절이 교사 글에 없으면 추론으로 표시한다", () => {
    const result = refineDraft(draft, five, "", undefined, { source: src });
    expect(result.inferred_fields).toEqual(["consequence"]);
    expect(result.confidence).toBe("low");
    expect(result.rationale).toContain("추론한 C 후속결과에 기대고 있습니다");
  });
  it("띄어쓰기·문장부호가 달라도 같은 구절이면 근거로 본다", () => {
    const result = refineDraft(draft, five, "", undefined, { source: "학습지를줌! 소리 지름, 학습지를 치움." });
    expect(result.inferred_fields).toEqual([]);
    expect(result.confidence).toBe("high");
  });
  it("교사가 적어 보낸 칸은 근거 구절이 없어도 추론이 아니다", () => {
    const result = refineDraft({ ...draft, evidence: { antecedent: "", behavior: "", consequence: "" } }, five, "", undefined, { source: "", provided: { antecedent: "a", behavior: "b", consequence: "c" } });
    expect(result.inferred_fields).toEqual([]);
  });
  it("교사 글에 있더라도 짧은 조각이나 칸 내용과 무관한 구절은 근거로 보지 않는다", () => {
    const src = "학습지를 줌. 소리 지름. 교사가 옆에 있었다.";
    const short = refineDraft({ ...draft, consequence: "교사가 활동을 중단시켰다", evidence: { ...draft.evidence, consequence: "교사" } }, five, "", undefined, { source: src });
    expect(short.inferred_fields).toEqual(["consequence"]);
    const unrelated = refineDraft({ ...draft, consequence: "활동을 중단시켰다", evidence: { ...draft.evidence, consequence: "교사가 옆에 있었다" } }, five, "", undefined, { source: src });
    expect(unrelated.inferred_fields).toEqual(["consequence"]);
  });
  it("추론 꼬리표는 남은 추론 칸에 맞게 다시 쓰고, 모두 확인하면 지운다", () => {
    const tagged = withInferenceNote("과제 뒤에 나타남.", ["antecedent", "consequence"]);
    expect(tagged).toContain("A 선행사건·C 후속결과");
    expect(withInferenceNote(tagged, ["consequence"])).toBe(`과제 뒤에 나타남. ${inferenceNote(["consequence"])}`);
    expect(withInferenceNote(tagged, [])).toBe("과제 뒤에 나타남.");
  });
  it("근거 문장을 두 번 붙이지 않는다", () => {
    const once = refineDraft({ ...draft, inferred_fields: ["consequence"] }, five);
    expect(refineDraft(once, five).rationale.match(/※ 이 가설은/g)).toHaveLength(1);
  });
});

describe("욕구 관찰 보완 (검토 반영)", () => {
  const byNeed = (by: Partial<Record<NeedKey, number>>) => NEED_ITEMS.map((item) => by[item.need] ?? 0);
  it("경계값: 4점부터 보통, 7점부터 높음", () => {
    const at = (score: number) => needProfile(NEED_ITEMS.map((item, i) => (item.need === "fun" ? [Math.min(3, score), Math.min(3, Math.max(0, score - 3)), Math.max(0, score - 6)][i % 3] : 0)))!;
    expect([3, 4, 6, 7].map((n) => [at(n).scores.fun, at(n).levels.fun])).toEqual([[3, "low"], [4, "medium"], [6, "medium"], [7, "high"]]);
  });
  it("아직 답하지 않은 문항이 있으면 계산하지 않고, 답한 개수만 센다", () => {
    const partial = byNeed({ love: 2 }).map((a, i) => (i < 3 ? null : a));
    expect(needProfile(partial)).toBeNull();
    expect(answeredCount(partial)).toBe(12);
  });
  it("세 욕구 이상이 같은 점수로 가장 높으면 하나를 고르지 않고 그렇다고 알린다", () => {
    const p = needProfile(byNeed({ love: 2, power: 2, fun: 2 }))!;
    expect(p.top).toEqual([]);
    expect(needSummary(p)).toContain("여러 욕구가 비슷하게 높게");
  });
  it("판단 보류면 기본 지도를 만들지 않고, 건강 단서나 신체적 불편이면 건강 확인을 먼저 쓴다", () => {
    const p = needProfile(byNeed({ fun: 3 }))!;
    expect(templateNeedGuidance(p, "unclear")).toBe("");
    expect(templateNeedGuidance(p, "escape", true).startsWith(HEALTH_FIRST)).toBe(true);
    expect(templateNeedGuidance(p, "physical").startsWith(HEALTH_FIRST)).toBe(true);
    expect(templateNeedGuidance(p, "escape")).not.toContain(HEALTH_FIRST);
  });
  it("문항은 문제행동이나 거부를 묻지 않는다", () => {
    for (const item of NEED_ITEMS) expect(item.text).not.toMatch(/맞서|거부|벗어나|장난을 치|고집/);
  });
  it("보고서에 확인하지 않은 추론이 남은 기록 수를 밝힌다", () => {
    const base = { occurred_at: "2026-12-07T01:00:00Z", place: "교실", frequency: 1, intensity: 1, duration_min: null, function: "escape" as const, strategy_ids: [], behavior: "소리" };
    const s = computeStats([{ ...base, inferred_fields: ["consequence"] }, { ...base, inferred_fields: ["place"] }, base], []);
    expect(s.inferredRecords).toBe(1);
    expect(templateNarrative("2026-12", s)).toContain("1건은 교사가 적지 않아 AI가 추론한 A·B·C를 아직 확인하지 않은 기록");
  });
});

describe("욕구 관찰(수업코칭)", () => {
  const answers = (by: Partial<Record<NeedKey, number>>) => NEED_ITEMS.map((item) => by[item.need] ?? 0);
  it("욕구마다 세 문항을 더해 점수와 수준을 계산하고 가장 높은 욕구를 고른다", () => {
    const p = needProfile(answers({ freedom: 3, fun: 1, love: 2 }))!;
    expect(p.scores).toEqual({ survival: 0, love: 6, power: 0, freedom: 9, fun: 3 });
    expect(p.levels).toMatchObject({ freedom: "high", love: "medium", fun: "low" });
    expect(p.top).toEqual(["freedom"]);
  });
  it("같은 점수면 모두 가장 높은 욕구로 보고, 모두 낮으면 두드러진 욕구가 없다", () => {
    expect(needProfile(answers({ power: 2, fun: 2 }))!.top).toEqual(["power", "fun"]);
    expect(needProfile(answers({ love: 1 }))!.top).toEqual([]);
  });
  it("문항 수가 맞지 않거나 범위를 벗어난 답은 계산하지 않는다", () => {
    expect(needProfile(null)).toBeNull();
    expect(needProfile([1, 2, 3])).toBeNull();
    expect(needProfile(answers({ love: 4 }))).toBeNull();
  });
  it("AI 가 쓰지 못한 지도 문장은 기능에 맞춘 지식 목록 문구로 채운다", () => {
    const p = needProfile(answers({ freedom: 3 }))!;
    expect(templateNeedGuidance(p, "escape")).toContain(NEEDS.freedom.byFunction.escape);
    expect(templateNeedGuidance(p, "physical")).toContain(NEEDS.freedom.approach[0]);
  });
  it("욕구 안내는 근거 목록과 연결되고 벌·격리를 권하지 않는다", () => {
    for (const k of NEED_KEYS) {
      for (const id of NEEDS[k].sources) expect(SOURCES).toHaveProperty(id);
      expect(JSON.stringify(NEEDS[k])).not.toMatch(/타임아웃|격리하|벌을/);
    }
  });
  it("예시 학생의 답은 모두 계산할 수 있고 서로 다른 욕구가 가장 높다", () => {
    const tops = SAMPLE_STUDENTS.map((s) => needProfile(s.needs_answers)?.top[0]);
    expect(tops).toEqual(["survival", "love", "fun"]);
  });
});

describe("주장애·수반장애 지원 계획", () => {
  const all = ["asd", "id", "ebd", "adhd"] as const;
  it("32가지 모든 경우에 계획을 만든다: 쌍은 n(n-1)/2개, 셋 이상이면 복합 원칙", () => {
    let cases = 0;
    for (const primary of all) {
      const others = all.filter((k) => k !== primary);
      for (let mask = 0; mask < 8; mask++) {
        const co = others.filter((_, i) => mask & (1 << i));
        const plan = supportPlan(primary, co);
        const n = co.length + 1;
        expect(plan.secondary.map((s) => s.key)).toEqual(co);
        expect(plan.pairs).toHaveLength((n * (n - 1)) / 2);
        expect(plan.pairs.every((p) => !!p.guide)).toBe(true);
        expect(!!plan.complex).toBe(n >= 3);
        const hasPrimary = plan.pairs.map((p) => p.key.split("+").includes(primary));
        expect(hasPrimary).toEqual([...hasPrimary].sort((x, y) => Number(y) - Number(x))); // 주장애가 든 쌍이 모두 먼저
        expect(new Set(plan.prefer).size).toBe(plan.prefer.length);
        expect(plan.prefer.length).toBeLessThanOrEqual(4);
        if (!co.length) expect(plan.prefer).toEqual([]);
        cases++;
      }
    }
    expect(cases).toBe(32);
  });
  it("주장애와 수반장애가 바뀌면 같은 조합이라도 1·2단계 지원이 달라진다", () => {
    const a = supportPlan("asd", ["id"]);
    const b = supportPlan("id", ["asd"]);
    expect(a.pairs.map((p) => p.key)).toEqual(b.pairs.map((p) => p.key));
    expect(a.primaryGuide).toBe(DISABILITY_GUIDES.asd);
    expect(b.primaryGuide).toBe(DISABILITY_GUIDES.id);
    expect(a.secondary[0].guide).toBe(SECONDARY_ADJUSTMENTS.id);
    expect(b.secondary[0].guide).toBe(SECONDARY_ADJUSTMENTS.asd);
  });
  it("수반장애 목록에서 주장애·중복·모르는 값을 빼고, 학생 저장 형식도 같은 규칙을 쓴다", () => {
    expect(normalizeCo("asd", ["adhd", "asd", "id", "adhd", "x"])).toEqual(["id", "adhd"]);
    expect(studentSchema.parse({ alias: "별", disability: "asd", co_disabilities: ["asd", "id"], school_level: "elementary", communication: "aac" }).co_disabilities).toEqual(["id"]);
    expect(disabilityText("asd", ["id"])).toBe("자폐성장애 (함께: 지적장애)");
    expect(disabilityText("asd", [])).toBe("자폐성장애");
  });
  it("모든 지침의 전략·출처가 목록에 있고, 기본 추천은 기능에 맞는 것만 조합 순서로 앞에 둔다", () => {
    for (const g of [...Object.values(PAIR_GUIDES), COMPLEX_GUIDE, ...Object.values(SECONDARY_ADJUSTMENTS)]) {
      for (const id of g.sources) expect(SOURCES).toHaveProperty(id);
      for (const id of "prefer" in g ? (g.prefer as string[]) : []) expect(STRATEGIES).toHaveProperty(id);
      expect(JSON.stringify(g)).not.toMatch(/타임아웃|격리하|신체 구속/);
    }
    expect(Object.keys(PAIR_GUIDES)).toHaveLength(6);
    const prefer = supportPlan("adhd", ["ebd"]).prefer;
    expect(prefer[0]).toBe("drc");
    expect(suggestStrategies("escape", [], false, prefer)[0]).toBe("drc");
    expect(suggestStrategies("sensory", [], false, prefer)).not.toContain("drc");
  });
  it("장애 조합이 기능에 맞는 대체행동 교수를 기본 추천에서 밀어내지 못한다", () => {
    for (const primary of ["asd", "id", "ebd", "adhd"] as const) for (const co of [[], ["id", "ebd", "adhd", "asd"]]) for (const fn of ["attention", "escape", "tangible", "sensory", "physical"] as const) {
      const prefer = supportPlan(primary, co).prefer;
      const core = coreTeaching(fn)!;
      expect(suggestStrategies(fn, [], false, prefer)).toContain(core);
    }
    expect(suggestStrategies("escape", [], false, supportPlan("adhd", ["ebd"]).prefer)).toContain("fct");
  });
  it("prefer 없이 부르면 예전 기본 추천과 같고, 건강 단서가 있으면 건강 확인이 맨 앞이며 DRA 는 빠진다", () => {
    expect(suggestStrategies("escape", [], false)).toEqual(["fct", "ncr", "dra", "curriculum"]);
    expect(suggestStrategies("attention", [], false)).toEqual(["fct", "ncr", "dra", "seating"]);
    const sick = suggestStrategies("escape", [], true, supportPlan("adhd", ["ebd"]).prefer);
    expect(sick[0]).toBe("health");
    expect(sick).not.toContain("dra");
    expect(sick).toContain("fct");
  });
});

describe("근거 자료", () => {
  it("모든 기능에 전략이 있고 출처가 실제 목록에 있다", () => {
    for (const fn of FUNCTION_KEYS) expect(strategiesFor(fn).length).toBeGreaterThan(0);
    for (const s of [...Object.values(STRATEGIES), ...Object.values(DISABILITY_GUIDES)]) {
      expect(s.sources.length).toBeGreaterThan(0);
      for (const id of s.sources) expect(SOURCES).toHaveProperty(id);
    }
  });
});

describe("대체행동 횟수", () => {
  const rec = (frequency: number, ...used: (number | null | undefined)[]): StatRecord => ({ occurred_at: "2026-12-07T01:00:00Z", place: "교실", frequency, intensity: 1, duration_min: null, function: "escape", strategy_ids: [], replacement_behaviors: used.map((u) => ({ used: u })) });
  it("적지 않은 기록은 빼고 0회는 센다. 문제행동도 같은 기록에서만 센다", () => {
    const s = computeStats([rec(3, 2, null), rec(4, 0), rec(9, null), rec(9)], [rec(6, 0), rec(5, undefined)]);
    expect(s.replacement).toEqual({ records: 2, uses: 2, incidents: 7 });
    expect(s.prevReplacement).toEqual({ records: 1, uses: 0, incidents: 6 });
    expect(s.incidents).toBe(25);
  });
  it("확인한 기록이 있을 때만 보고서에 쓰고 효과로 단정하지 않는다", () => {
    const text = templateNarrative("2026-12", computeStats([rec(3, 2)], [rec(6, 0)]));
    expect(text).toContain("기록 1건에서 대체행동은 2회, 문제행동은 3회");
    expect(text).toContain("지난달에는 1건에서 대체행동 0회, 문제행동 6회");
    expect(text).toContain("단정하지 않습니다");
    expect(templateNarrative("2026-12", computeStats([rec(3)], []))).not.toContain("[대체행동 사용]");
  });
  it("서버는 빈 값과 0을 받고 음수와 소수는 거른다", () => {
    const ok = (used?: unknown) => replacementSchema.safeParse({ behavior: "요청", how: "", used }).success;
    expect([ok(), ok(null), ok(0), ok(200)]).toEqual([true, true, true, true]);
    expect([ok(-1), ok(1.5), ok(201), ok("2")]).toEqual([false, false, false, false]);
  });
  it("확인한 기록이 적으면 글에도 한계를 쓴다", () => {
    const note = (n: number) => replacementNote(computeStats(Array.from({ length: n }, () => rec(1, 1)), []));
    expect(note(1)).toContain("1건뿐이어서");
    expect(note(5)).not.toContain("뿐이어서");
    expect(note(5)).toContain("문제행동이 없던 때");
  });
  it("글에 쓰인 숫자가 바뀌면 지난달 숫자라도 오래된 글로 알린다", () => {
    const saved = computeStats([rec(3, 2)], [rec(6, 0)]);
    expect(isStale(saved, computeStats([rec(3, 2)], [rec(6, 0)]))).toBe(false);
    expect(isStale(saved, computeStats([rec(3, 1)], [rec(6, 0)]))).toBe(true);
    expect(isStale(saved, computeStats([rec(3, 2)], [rec(6, 1)]))).toBe(true);
    expect(isStale(saved, computeStats([rec(3, 2)], [rec(7, 0)]))).toBe(true);
    // DB 의 jsonb 는 키 순서를 바꾼다.
    expect(isStale({ ...saved, byFunction: Object.fromEntries(Object.entries(saved.byFunction).reverse()) as typeof saved.byFunction }, saved)).toBe(false);
  });
  it("이 기능이 생기기 전에 저장한 보고서도 열린다", () => {
    const old: Partial<MonthlyStats> = { ...computeStats([rec(3)], []) };
    delete old.replacement;
    delete old.prevReplacement;
    expect(isStale(old, computeStats([rec(3)], []))).toBe(false);
    expect(isStale(old, computeStats([rec(3, 0)], []))).toBe(true);
  });
  it("기능을 바꿔도 횟수를 적은 대체행동은 남기고 같은 항목을 두 번 넣지 않는다", () => {
    const counted = { ...DEFAULT_REPLACEMENTS.escape[0], used: 0 };
    const attention = replacementsFor("attention", [counted]);
    expect(attention).toEqual([DEFAULT_REPLACEMENTS.attention[0], counted]);
    expect(replacementsFor("escape", attention)).toEqual([counted]);
    expect(replacementsFor("attention", Array.from({ length: 5 }, (_, i) => ({ behavior: `행동${i}`, how: "", used: 1 })))).toHaveLength(5);
  });
});

describe("이름 의심 오탐", () => {
  // 실제 AI 초안에 자주 나온 표현이다. 헛경고가 잦으면 교사가 경고를 읽지 않게 된다.
  it.each(["학습지 구기기 대신 카드 건네기", "상황 전후에 학생이 한 말", "이후의 과제", "'기다림' 그림카드", "구체적인 지시나 상황", "조용한 곳으로 이동할 학생", "감각을 유지하는 행동", "지원한 학생", "주변의 학생"])("의심하지 않는다: %s", (t) => expect(checkPrivacy(t).nameSuspects).toEqual([]));
  // 지어낸 이름이다.
  it.each([["김민기가 책상을 쳤다", "김민기"], ["이윤하는 울었다", "이윤하"], ["박지한 학생", "박지한"], ["최서림이 웃었다", "최서림"], ["이동하가 밀었다", "이동하"], ["김노을 학생", "김노을"], ["정해진에게 말했다", "정해진"], ["이용한이 밀었다", "이용한"]])("이름은 그대로 찾는다: %s", (t, name) => expect(checkPrivacy(t).nameSuspects).toContain(name));
});

describe("보고서가 오래됐는지", () => {
  const rec = (over: Partial<StatRecord> = {}): StatRecord => ({ occurred_at: "2026-12-07T01:00:00Z", place: "교실", frequency: 2, intensity: 1, duration_min: 3, function: "escape", strategy_ids: ["choice"], behavior: "소리 지름", ...over });
  const saved = computeStats([rec()], []);
  // 횟수는 그대로이고 글에 쓰이는 다른 내용만 바뀐 경우다.
  it.each<[string, Partial<StatRecord>]>([
    ["요일", { occurred_at: "2026-12-08T01:00:00Z" }],
    ["주", { occurred_at: "2026-12-14T01:00:00Z" }],
    ["시간대", { occurred_at: "2026-12-07T05:00:00Z" }],
    ["장소", { place: "급식실" }],
    ["강도", { intensity: 3 }],
    ["지속 시간", { duration_min: 10 }],
    ["전략", { strategy_ids: ["fct"] }],
    ["건강 단서", { setting_event: "배가 아프다고 함" }],
  ])("%s만 바꿔도 알린다", (_, over) => expect(isStale(saved, computeStats([rec(over)], []))).toBe(true));
  it("예전에 저장해 항목이 빠진 통계는 있는 항목만 비교한다", () => {
    const old: Partial<MonthlyStats> = { records: 1, incidents: 2, prevIncidents: 0, byPlace: saved.byPlace };
    expect(isStale(old, saved)).toBe(false);
    expect(isStale(old, computeStats([rec({ place: "급식실" })], []))).toBe(true);
  });
  it("DB 를 거쳐 키 순서가 바뀌거나 기록을 읽은 순서가 달라도 잘못 알리지 않는다", () => {
    const rows = [rec({ place: "교실", strategy_ids: ["fct"] }), rec({ place: "급식실", strategy_ids: ["choice"] })];
    const now = computeStats(rows, []);
    const shuffled = Object.fromEntries(Object.entries(now).reverse()) as unknown as MonthlyStats;
    expect(isStale(shuffled, now)).toBe(false);
    expect(isStale(computeStats([...rows].reverse(), []), now)).toBe(false);
  });
  it("횟수가 같은 장소나 전략이 많아도 읽은 순서에 따라 목록이 달라지지 않는다", () => {
    const rows = ["가", "나", "다", "라", "마", "바"].map((place, i) => rec({ place, strategy_ids: [["fct", "choice", "ncr", "dra", "predict", "curriculum"][i]] }));
    expect(computeStats([...rows].reverse(), [])).toEqual(computeStats(rows, []));
  });
});

describe("기능을 바꿀 때의 대체행동", () => {
  const ai = [{ behavior: "AI가 제안한 행동", how: "AI가 쓴 방법" }];
  const mine = { behavior: "직접 쓴 행동", how: "" };
  it("직접 쓴 것은 남기고, 손대지 않은 AI 초안과 기본 문구는 새 기능에 맞게 바꾼다", () => {
    expect(replacementsFor("attention", [mine, ...ai, DEFAULT_REPLACEMENTS.escape[0]], ai)).toEqual([DEFAULT_REPLACEMENTS.attention[0], mine]);
  });
  it("AI 초안이나 기본 문구를 조금이라도 고쳤으면 남긴다", () => {
    const edited = { ...ai[0], how: "내가 고친 방법" };
    const editedDefault = { ...DEFAULT_REPLACEMENTS.escape[0], how: "내가 고친 방법" };
    expect(replacementsFor("attention", [edited, editedDefault], ai)).toEqual([DEFAULT_REPLACEMENTS.attention[0], edited, editedDefault]);
  });
  it("빈 칸은 남기지 않고, 직접 쓴 것이 5개면 기본 문구를 더하지 않는다", () => {
    expect(replacementsFor("attention", [{ behavior: " ", how: "" }])).toEqual(DEFAULT_REPLACEMENTS.attention);
    const five = Array.from({ length: 5 }, (_, i) => ({ behavior: `직접 ${i}`, how: "" }));
    expect(replacementsFor("attention", five)).toEqual(five);
  });
});

describe("버그 재현: AI 가 고른 전략에서도 기능에 맞는 대체행동 교수를 지킨다", () => {
  it("AI 가 보상 체계만 골라도 기능에 맞는 대체행동 교수(FCT)를 함께 남긴다", () => {
    const result = refineDraft({ ...draft, function: "escape", strategy_ids: ["token", "drc"] }, five);
    expect(result.strategy_ids).toContain("fct");
    expect(result.strategy_ids).toEqual(expect.arrayContaining(["token", "drc"]));
  });
  it("교사가 직접 고른 전략은 바꾸지 않는다", () => {
    const result = refineDraft({ ...draft, function: "escape", strategy_ids: ["token"] }, five, "", ["token"]);
    expect(result.strategy_ids).toEqual(["token"]);
  });
});

describe("코드 리뷰 재현: 짧은 행동", () => {
  it("3. '울었다'처럼 짧아도 교사 글에 그대로 있는 칸은 추론으로 보지 않는다", () => {
    const result = refineDraft({ ...draft, behavior: "울었다", evidence: { ...draft.evidence, behavior: "울었다" } }, five, "", undefined, { source: "학습지를 줌. 수업 중 울었다. 학습지를 치움." });
    expect(result.inferred_fields).not.toContain("behavior");
    expect(result.confidence).toBe("high");
  });
  it("3. 짧은 조각이 교사 글에 있어도 칸 내용과 무관하면 여전히 추론으로 본다", () => {
    const result = refineDraft({ ...draft, consequence: "교사가 활동을 중단시켰다", evidence: { ...draft.evidence, consequence: "교사" } }, five, "", undefined, { source: "학습지를 줌. 소리 지름. 교사가 옆에 있었다." });
    expect(result.inferred_fields).toContain("consequence");
  });
});
