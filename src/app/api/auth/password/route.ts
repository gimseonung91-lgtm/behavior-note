import { flagsOf, passwordSchema } from "@/lib/accounts";
import { setOwnPassword } from "@/lib/server/admin";
import { checkPassword } from "@/lib/server/attempts";
import { ApiError, readJson, route } from "@/lib/server/http";
import { requireUser } from "@/lib/server/supabase";

/** 로그인한 채 자리를 비운 화면에서 남이 바꾸지 못하도록 지금 비밀번호를 다시 확인한다. */
export const POST = route(async (req) => {
  const { supabase, user } = await requireUser({ allowMustChange: true });
  if (flagsOf(user).shared) throw new ApiError(403, "여러 사람이 함께 쓰는 시연용 계정은 비밀번호를 바꿀 수 없습니다.");
  const { current, next } = await readJson(req, passwordSchema);
  if (!(await checkPassword(req, supabase, user.email!, current))) throw new ApiError(400, "지금 비밀번호가 맞지 않습니다.");
  await setOwnPassword(user.id, next);
  await supabase.auth.signOut({ scope: "global" }); // 다른 기기에 남은 로그인도 끊는다.
});
