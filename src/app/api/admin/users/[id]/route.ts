import { accountActionSchema, deleteAccountSchema } from "@/lib/accounts";
import { changeAccount, deleteAccount, requireAdmin } from "@/lib/server/admin";
import { readJson, route, uuidParam } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string }> };

/** 비밀번호 재설정, 사용 중지, 다시 사용. 새 비밀번호는 이 응답에서 한 번만 돌려준다. */
export const POST = route<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const id = await uuidParam(params);
  const { action } = await readJson(req, accountActionSchema);
  return changeAccount(id, action);
});

/** 탈퇴 처리. 학생·기록·보고서까지 지워지므로 아이디를 다시 입력받아 대상이 맞는지 확인한다. */
export const DELETE = route<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const id = await uuidParam(params);
  const { confirm } = await readJson(req, deleteAccountSchema);
  await deleteAccount(id, confirm);
});
