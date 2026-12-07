import { createDemo, listAccounts, requireAdmin } from "@/lib/server/admin";
import { route } from "@/lib/server/http";

/** 회원 목록. 학생 기록이나 비밀번호는 포함하지 않는다. */
export const GET = route(async () => {
  await requireAdmin();
  return { accounts: await listAccounts() };
});

/** 시연용 계정 만들기. 아이디와 비밀번호를 서버가 정하고 이 응답에서 한 번만 돌려준다. */
export const POST = route(async () => {
  await requireAdmin();
  return createDemo();
});
