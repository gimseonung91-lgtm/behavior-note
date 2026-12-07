import { z } from "zod";
import { monthSchema, recordSchema } from "@/lib/schemas";
import { dbCheck, readJson, route } from "@/lib/server/http";
import { guardRecord } from "@/lib/server/records";
import { requireUser } from "@/lib/server/supabase";
import { monthRange } from "@/lib/time";

const querySchema = z.object({ student_id: z.uuid().optional(), month: monthSchema.optional() });

export const GET = route(async (req) => {
  const { supabase } = await requireUser();
  const q = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  let query = supabase.from("record_details").select("*").order("occurred_at", { ascending: false }).limit(200);
  if (q.student_id) query = query.eq("student_id", q.student_id);
  if (q.month) {
    const { from, to } = monthRange(q.month);
    query = query.gte("occurred_at", from).lt("occurred_at", to);
  }
  const { data, error } = await query;
  dbCheck(error);
  return { records: data };
});

export const POST = route(async (req) => {
  const { supabase } = await requireUser();
  const body = await readJson(req, recordSchema);
  guardRecord(body);
  const { data, error } = await supabase.rpc("save_record", { p_id: null, p_record: body.record, p_analysis: body.analysis });
  dbCheck(error);
  return { id: data };
});
