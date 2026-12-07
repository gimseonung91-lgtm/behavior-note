/** 환경변수를 붙여 넣을 때 생기는 공백이나 뒤쪽 경로(/rest/v1/)는 정리하고, 주소 형식이 아니면 null 을 돌려준다. */
export function parseSupabaseEnv(rawUrl?: string, rawKey?: string): { url: string; key: string } | null {
  const key = rawKey?.trim();
  if (!rawUrl || !key || !URL.canParse(rawUrl.trim())) return null;
  const { protocol, origin } = new URL(rawUrl.trim());
  return protocol === "https:" || protocol === "http:" ? { url: origin, key } : null;
}

export const supabaseEnv = () => parseSupabaseEnv(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
