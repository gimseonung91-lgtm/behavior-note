/** 서버(Vercel)는 UTC 이므로 달·시간 계산은 항상 이 파일의 한국 시간 함수를 쓴다. 한국은 서머타임이 없다. */
const KST_MS = 9 * 60 * 60 * 1000;

export interface KstParts {
  date: string;
  month: string;
  hour: number;
  weekday: number;
  day: number;
}

export function toKst(iso: string | Date): KstParts {
  const d = new Date(new Date(iso).getTime() + KST_MS);
  const date = d.toISOString().slice(0, 10);
  return { date, month: date.slice(0, 7), hour: d.getUTCHours(), weekday: d.getUTCDay(), day: d.getUTCDate() };
}

export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  return {
    from: new Date(Date.UTC(y, m - 1, 1) - KST_MS).toISOString(),
    to: new Date(Date.UTC(y, m, 1) - KST_MS).toISOString(),
  };
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** <input type="datetime-local"> 값(한국 시간) ↔ ISO */
export const localInputToIso = (v: string) => new Date(`${v}:00+09:00`).toISOString();
export const isoToLocalInput = (iso: string | Date) =>
  new Date(new Date(iso).getTime() + KST_MS).toISOString().slice(0, 16);
export const formatKst = (iso: string) => isoToLocalInput(iso).replace("T", " ");

/** n일 전 날짜. 주말이면 앞선 금요일로 옮긴다(예시 기록이 수업 없는 날에 찍히지 않게). */
export function schoolDayBefore(days: number, now = new Date()): string {
  const at = (n: number) => toKst(new Date(now.getTime() - n * 86_400_000));
  const { weekday } = at(days);
  return at(days + (weekday === 6 ? 1 : weekday === 0 ? 2 : 0)).date;
}
