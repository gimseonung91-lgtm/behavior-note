import { hasHealthClue, type Observed } from "./analysis";
import { FUNCTION_KEYS, type FunctionKey } from "./constants";
import { toKst } from "./time";

export interface StatRecord extends Partial<Observed> {
  occurred_at: string;
  place: string;
  frequency: number;
  intensity: number;
  duration_min: number | null;
  function: FunctionKey;
  strategy_ids: string[];
  replacement_behaviors?: { used?: number | null }[];
}

/** 대체행동을 썼는지 확인한 기록만 모은 합계. 문제행동도 같은 기록에서만 센다. */
export interface ReplacementTally {
  records: number;
  uses: number;
  incidents: number;
}

export interface MonthlyStats {
  records: number;
  incidents: number;
  prevIncidents: number;
  activeDays: number;
  avgIntensity: number | null;
  avgDuration: number | null;
  byFunction: Record<FunctionKey, number>;
  recordsByFunction: Record<FunctionKey, number>;
  byTime: { label: string; count: number }[];
  byWeekday: { label: string; count: number }[];
  byWeek: { label: string; count: number }[];
  byPlace: { label: string; count: number }[];
  topStrategies: string[];
  replacement: ReplacementTally;
  prevReplacement: ReplacementTally;
  /** 통증·질병·수면·투약 단서가 있거나 신체적 불편으로 추정한 기록 수 */
  healthRecords: number;
}

const TIME_BANDS: [string, number, number][] = [
  ["등교 전후 (~9시)", 0, 9],
  ["오전 (9~12시)", 9, 12],
  ["점심 (12~13시)", 12, 13],
  ["오후 (13~16시)", 13, 16],
  ["방과 후 (16시~)", 16, 24],
];
const round1 = (n: number) => Math.round(n * 10) / 10;
const mean = (v: number[]) => (v.length ? round1(v.reduce((a, b) => a + b, 0) / v.length) : null);

function tallyReplacement(records: Pick<StatRecord, "frequency" | "replacement_behaviors">[]): ReplacementTally {
  const sum: ReplacementTally = { records: 0, uses: 0, incidents: 0 };
  for (const r of records) {
    const used = (r.replacement_behaviors ?? []).flatMap((b) => (b.used == null ? [] : [b.used]));
    if (!used.length) continue;
    sum.records += 1;
    sum.uses += used.reduce((a, b) => a + b, 0);
    sum.incidents += r.frequency;
  }
  return sum;
}

/** 보고서의 모든 숫자는 여기서 계산한다. AI는 숫자를 만들지 않는다. */
export function computeStats(records: StatRecord[], prev: Pick<StatRecord, "frequency" | "replacement_behaviors">[]): MonthlyStats {
  const zero = () => Object.fromEntries(FUNCTION_KEYS.map((k) => [k, 0])) as Record<FunctionKey, number>;
  const byFunction = zero();
  const recordsByFunction = zero();
  const byTime = TIME_BANDS.map(([label]) => ({ label, count: 0 }));
  const byWeekday = ["월", "화", "수", "목", "금", "토", "일"].map((label) => ({ label, count: 0 }));
  const byWeek = [1, 2, 3, 4, 5].map((n) => ({ label: `${n}주`, count: 0 }));
  const places = new Map<string, number>();
  const strategies = new Map<string, number>();
  const days = new Set<string>();

  for (const r of records) {
    const t = toKst(r.occurred_at);
    days.add(t.date);
    byFunction[r.function] += r.frequency;
    recordsByFunction[r.function] += 1;
    byTime[TIME_BANDS.findIndex(([, a, b]) => t.hour >= a && t.hour < b)].count += r.frequency;
    byWeekday[(t.weekday + 6) % 7].count += r.frequency;
    byWeek[Math.floor((t.day - 1) / 7)].count += r.frequency;
    const place = r.place.trim() || "장소 미기록";
    places.set(place, (places.get(place) ?? 0) + r.frequency);
    for (const s of r.strategy_ids) strategies.set(s, (strategies.get(s) ?? 0) + 1);
  }
  const desc = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);

  return {
    records: records.length,
    incidents: records.reduce((a, r) => a + r.frequency, 0),
    prevIncidents: prev.reduce((a, r) => a + r.frequency, 0),
    activeDays: days.size,
    avgIntensity: mean(records.map((r) => r.intensity)),
    avgDuration: mean(records.flatMap((r) => (r.duration_min == null ? [] : [Number(r.duration_min)]))),
    byFunction,
    recordsByFunction,
    byTime,
    byWeekday,
    byWeek,
    byPlace: desc(places).slice(0, 5).map(([label, count]) => ({ label, count })),
    healthRecords: records.filter((r) => r.function === "physical" || hasHealthClue(r)).length,
    topStrategies: desc(strategies).slice(0, 4).map(([id]) => id),
    replacement: tallyReplacement(records),
    prevReplacement: tallyReplacement(prev),
  };
}

/** 보고서 글에 쓰인 숫자가 지금 기록과 다른지 본다. 예전에 저장한 통계에는 일부 항목이 없을 수 있다. */
export function isStale(saved: Partial<MonthlyStats>, now: MonthlyStats): boolean {
  const key = (s: Partial<MonthlyStats>) => JSON.stringify([
    s.records, s.incidents, s.prevIncidents,
    FUNCTION_KEYS.map((k) => s.byFunction?.[k] ?? 0),
    [s.replacement, s.prevReplacement].map((t) => [t?.records ?? 0, t?.uses ?? 0, t?.incidents ?? 0]),
  ]);
  return key(saved) !== key(now);
}
