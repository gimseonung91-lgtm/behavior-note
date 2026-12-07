import { SAMPLE_STUDENTS } from "@/lib/sample";
import { dbCheck, route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { localInputToIso, toKst } from "@/lib/time";

/** 예시 데이터만 지우고 다시 넣는다. 교사가 직접 만든 학생은 건드리지 않는다. */
export const POST = route(async () => {
  const { supabase } = await requireUser();
  dbCheck((await supabase.from("students").delete().eq("is_sample", true)).error);
  for (const { records, ...student } of SAMPLE_STUDENTS) {
    const { data, error } = await supabase.from("students").insert({ ...student, is_sample: true }).select();
    dbCheck(error);
    for (const r of records) {
      const date = toKst(new Date(Date.now() - r.ago * 86_400_000)).date;
      const { error: saveError } = await supabase.rpc("save_record", {
        p_id: null,
        p_record: { student_id: data![0].id, occurred_at: localInputToIso(`${date}T${r.time}`), place: r.place, raw_text: r.raw, setting_event: r.se ?? "", antecedent: r.a, behavior: r.b, consequence: r.c, frequency: r.n ?? 1, duration_min: r.min ?? null, intensity: r.level ?? 1 },
        p_analysis: { source: "sample", ai_draft: null, function: r.fn, confidence: "medium", rationale: r.why, replacement_behaviors: [{ behavior: r.alt[0], how: r.alt[1] }], strategy_ids: r.st, needs_check: [], teacher_note: "" },
      });
      dbCheck(saveError);
    }
  }
});
