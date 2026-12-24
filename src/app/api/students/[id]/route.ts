import { ApiError, dbCheck, guardPrivacy, readJson, route, uuidParam } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { studentSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = await uuidParam(params);
  const { supabase } = await requireUser();
  const { confirmNames, ...student } = await readJson(req, studentSchema);
  guardPrivacy(confirmNames, student.alias, `${student.alias} 학생`, student.traits);
  const { data, error } = await supabase.from("students").update(student).eq("id", id).select();
  dbCheck(error);
  if (!data?.length) throw new ApiError(404, "학생을 찾을 수 없습니다.");
  return { student: data[0] };
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const id = await uuidParam(params);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("students").delete().eq("id", id).select();
  dbCheck(error);
  if (!data?.length) throw new ApiError(404, "학생을 찾을 수 없습니다.");
});
