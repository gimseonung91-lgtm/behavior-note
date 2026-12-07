import "server-only";
import type { RecordInput } from "../schemas";
import { guardPrivacy } from "./http";

/** 기록에 들어가는 모든 자유 입력(AI 초안 포함)을 점검한다. */
export function guardRecord({ record, analysis, confirmNames }: RecordInput) {
  const strings: string[] = [];
  const collect = (v: unknown): void => {
    if (typeof v === "string") strings.push(v);
    else if (v && typeof v === "object") Object.values(v).forEach(collect);
  };
  const { student_id, occurred_at, ...free } = record;
  void student_id;
  void occurred_at;
  collect(free);
  collect(analysis);
  guardPrivacy(confirmNames, ...strings);
}
