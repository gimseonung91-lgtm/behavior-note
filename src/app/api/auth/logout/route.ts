import { route } from "@/lib/server/http";
import { createSupabase } from "@/lib/server/supabase";

export const POST = route(async () => {
  const supabase = await createSupabase();
  // 공유 테스트 계정이므로 이 브라우저만 로그아웃한다.
  await supabase.auth.signOut({ scope: "local" });
});
