import { createAccountSchema } from "@/lib/accounts";
import { createAccount, listAccounts, requireAdmin } from "@/lib/server/admin";
import { guardPrivacy, readJson, route } from "@/lib/server/http";

export const GET = route(async () => {
  await requireAdmin();
  return { accounts: await listAccounts() };
});

/** 만든 비밀번호는 이 응답에서 한 번만 돌려주고 어디에도 저장하지 않는다. */
export const POST = route(async (req) => {
  await requireAdmin();
  const { login, shared } = await readJson(req, createAccountSchema);
  guardPrivacy(false, login);
  return createAccount(login, shared);
});
