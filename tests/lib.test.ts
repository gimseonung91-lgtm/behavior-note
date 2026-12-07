import { describe, expect, it } from "vitest";
import { needsSafetyNotice, refineDraft } from "@/lib/analysis";
import { FUNCTION_KEYS } from "@/lib/constants";
import { SOURCES } from "@/lib/knowledge/sources";
import { DISABILITY_GUIDES, STRATEGIES, strategiesFor } from "@/lib/knowledge/strategies";
import { templateNarrative } from "@/lib/narrative";
import { checkPrivacy, maskAlias } from "@/lib/privacy";
import type { AiDraft } from "@/lib/schemas";
import { computeStats, type StatRecord } from "@/lib/stats";
import { localInputToIso, monthRange, shiftMonth, toKst } from "@/lib/time";

describe("개인정보 점검", () => {
  it.each(["010-1234-5678", "010 1234 5678", "01012345678", "０１０１２３４５６７８", "02-123-4567"])("전화번호 %s 차단", (v) => {
    expect(checkPrivacy(`보호자 ${v} 통화`).blocked).toContain("전화번호");
  });
  it.each(["150101-3123456", "1501013123456", "150101 4123456"])("주민등록번호 %s 차단", (v) => {
    expect(checkPrivacy(v).blocked).toContain("주민등록번호");
  });
  it("이메일 차단", () => expect(checkPrivacy("a.b@school.kr").blocked).toEqual(["이메일"]));
  it.each(["김철수 학생이 소리를 질렀다", "박서준이가 책상을 밀었다"])("이름 의심 경고: %s", (v) => {
    expect(checkPrivacy(v).nameSuspects).toHaveLength(1);
  });
  it.each(["수학 시간에 학습지를 주자 10분 동안 소리를 질렀다", "담임 선생님이 다가가자 멈췄다", "2026-12-07 10:30 교실에서 3회 때림", "고학년 학생과 부딪힘"])("평범한 문장은 통과: %s", (v) => {
    expect(checkPrivacy(v)).toEqual({ blocked: [], nameSuspects: [] });
  });
  it("별칭을 가린다", () => expect(maskAlias("별님이 울었다. 별님은 앉았다", "별님")).toBe("학생이 울었다. 학생은 앉았다"));
});

describe("한국 시간", () => {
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
    expect(templateNarrative("2026-12", s)).toContain("지난달 7회보다 2회 줄었습니다");
  });
});

const draft: AiDraft = { setting_event: "", antecedent: "학습지를 줌", behavior: "소리 지름", consequence: "학습지를 치움", place: "", frequency: 1, duration_min: null, intensity: 1, function: "escape", confidence: "high", rationale: "", replacement_behaviors: [{ behavior: "도움 요청", how: "" }], strategy_ids: ["choice", "matched", "made-up"], needs_check: [] };

describe("AI 초안 보정", () => {
  it("없는 전략과 기능에 맞지 않는 전략을 뺀다", () => expect(refineDraft(draft, 5).strategy_ids).toEqual(["choice"]));
  it("유효한 전략이 없으면 기본 전략을 채운다", () => expect(refineDraft({ ...draft, strategy_ids: ["x"] }, 5).strategy_ids.length).toBeGreaterThan(0));
  it("기록이 적으면 확신 수준을 낮춘다", () => {
    expect(refineDraft(draft, 5).confidence).toBe("high");
    expect(refineDraft(draft, 2).confidence).toBe("medium");
    expect(refineDraft({ ...draft, consequence: " " }, 5).confidence).toBe("low");
  });
  it("위험 행동은 규칙으로도 잡는다", () => {
    expect(needsSafetyNotice({ behavior: "자기 머리를 때림", intensity: 1 })).toBe(true);
    expect(needsSafetyNotice({ behavior: "자리에 앉지 않음", intensity: 1 })).toBe(false);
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
