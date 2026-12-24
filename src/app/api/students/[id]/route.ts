import { ApiError, dbCheck, guardPrivacy, readJson, route, uuidParam } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { normalizeCo } from "@/lib/knowledge/comorbidity";
import { studentUpdateSchema } from "@/lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req, { params }) => {
  const id = await uuidParam(params);
  const { supabase } = await requireUser();
  const { confirmNames, co_disabilities: sent, ...student } = await readJson(req, studentUpdateSchema);
  guardPrivacy(confirmNames, student.alias, `${student.alias} 학생`, student.traits);
  // 수반장애를 보내지 않았으면 기존 값을 지키되, 주장애가 바뀌었으면 그 값은 뺀다.
  let co = sent;
  if (co === undefined) {
    const { data: current, error: readError } = await supabase.from("students").select("co_disabilities").eq("id", id);
    dbCheck(readError);
    if (!current?.length) throw new ApiError(404, "학생을 찾을 수 없습니다.");
    co = current[0].co_disabilities ?? [];
  }
  // 보내지 않은 칸(undefined)은 바꾸지 않는다.
  const changes = Object.fromEntries(Object.entries({ ...student, co_disabilities: normalizeCo(student.disability, co) }).filter(([, v]) => v !== undefined));
  const { data, error } = await supabase.from("students").update(changes).eq("id", id).select();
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
