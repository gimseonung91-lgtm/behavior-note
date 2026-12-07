import { flagsOf, toLoginId, withdrawSchema } from "@/lib/accounts";
import { deleteOwnAccount } from "@/lib/server/admin";
import { loginAttempts } from "@/lib/server/attempts";
import { ApiError, readJson, route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";

export const GET = route(async () => {
  const { user } = await requireUser({ allowMustChange: true });
  const { admin, shared, mustChange } = flagsOf(user);
  return { login: toLoginId(user.email), admin, shared, mustChange };
});

/** 회원 탈퇴. 자료가 모두 지워지므로 비밀번호를 다시 확인한다. */
export const DELETE = route(async (req) => {
  const { supabase, user } = await requireUser();
  const { admin, shared } = flagsOf(user);
  if (shared) throw new ApiError(403, "여러 사람이 함께 쓰는 시연용 계정은 탈퇴할 수 없습니다.");
  if (admin) throw new ApiError(403, "관리자 계정은 앱에서 탈퇴할 수 없습니다.");
  const { password } = await readJson(req, withdrawSchema);
  const attempts = loginAttempts(req, user.email!);
  const { error } = await supabase.auth.signInWithPassword({ email: user.email!, password });
  if (error) {
    attempts.fail();
    throw new ApiError(400, "비밀번호가 맞지 않습니다.");
  }
  await deleteOwnAccount(user.id);
  await supabase.auth.signOut({ scope: "local" });
});
