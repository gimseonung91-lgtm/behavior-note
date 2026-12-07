import { recordSchema } from "@/lib/schemas";
import { ApiError, dbCheck, readJson, route, uuidParam } from "@/lib/server/http";
import { guardRecord } from "@/lib/server/records";
import { requireUser } from "@/lib/server/supabase";

type Ctx = { params: Promise<{ id: string }> };
const notFound = () => new ApiError(404, "기록을 찾을 수 없습니다.");

export const GET = route<Ctx>(async (_req, { params }) => {
  const id = await uuidParam(params);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("record_details").select("*").eq("id", id);
  dbCheck(error);
  if (!data?.length) throw notFound();
  return { record: data[0] };
});

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = await uuidParam(params);
  const { supabase } = await requireUser();
  const body = await readJson(req, recordSchema);
  guardRecord(body);
  const { data, error } = await supabase.rpc("save_record", { p_id: id, p_record: body.record, p_analysis: body.analysis });
  dbCheck(error);
  if (!data) throw notFound();
  return { id: data };
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = await uuidParam(params);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("abc_records").delete().eq("id", id).select();
  dbCheck(error);
  if (!data?.length) throw notFound();
});
