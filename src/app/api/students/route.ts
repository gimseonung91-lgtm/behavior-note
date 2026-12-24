import { dbCheck, guardPrivacy, readJson, route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";
import { studentSchema } from "@/lib/schemas";

export const GET = route(async () => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("students").select("*").order("created_at");
  dbCheck(error);
  return { students: data };
});

export const POST = route(async (req) => {
  const { supabase } = await requireUser();
  const { confirmNames, ...student } = await readJson(req, studentSchema);
  guardPrivacy(confirmNames, student.alias, `${student.alias} 학생`, student.traits);
  const { data, error } = await supabase.from("students").insert(student).select().single();
  dbCheck(error);
  return { student: data };
});
