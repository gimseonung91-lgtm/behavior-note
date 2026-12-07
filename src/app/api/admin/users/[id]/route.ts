import { accountActionSchema } from "@/lib/accounts";
import { changeAccount, requireAdmin } from "@/lib/server/admin";
import { readJson, route, uuidParam } from "@/lib/server/http";

/** 비밀번호 재설정, 사용 중지, 다시 사용. 삭제는 학생 기록까지 지워지므로 제공하지 않는다. */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  await requireAdmin();
  const id = await uuidParam(params);
  const { action } = await readJson(req, accountActionSchema);
  return changeAccount(id, action);
});
