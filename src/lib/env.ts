type Checked = { url: string; key: string; problem?: undefined } | { problem: string };

/** 붙여 넣을 때 딸려 온 공백, 따옴표, "이름=" 을 뗀다. */
const clean = (raw = "") => raw.trim().replace(/^SUPABASE_[A-Z_]+\s*=\s*/, "").replace(/^["'`]+|["'`]+$/g, "").trim();

/** RLS 를 우회하는 키인지 본다. 이 키가 일반 키 자리에 들어가면 본인 자료만 보는 규칙이 풀릴 수 있다. */
function isSecretKey(key: string) {
  if (key.startsWith("sb_secret_")) return true;
  try {
    return JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role";
  } catch {
    return false;
  }
}

/** 무엇이 잘못됐는지 이름과 종류만 알려 준다. 설정값은 문구에 절대 넣지 않는다. */
export function checkSupabaseEnv(rawUrl?: string, rawKey?: string): Checked {
  const address = clean(rawUrl);
  const key = clean(rawKey);
  if (!address) return { problem: "SUPABASE_URL 값이 비어 있습니다." };
  if (/^(sb_|eyJ)/.test(address)) return { problem: "SUPABASE_URL 에 주소가 아니라 키가 들어 있습니다." };
  if (/^postgres/.test(address)) return { problem: "SUPABASE_URL 에 데이터베이스 직접 연결용 주소가 들어 있습니다." };
  const id = /^(?:https:\/\/(?:www\.)?supabase\.com\/dashboard\/project\/)?([a-z0-9]{20})(?:[/?#].*)?$/.exec(address)?.[1];
  const full = id ? `https://${id}.supabase.co` : /^[a-z0-9-]+\.supabase\.co(\/|$)/.test(address) ? `https://${address}` : address;
  if (!URL.canParse(full) || !/^https?:$/.test(new URL(full).protocol)) return { problem: "SUPABASE_URL 이 https:// 로 시작하는 주소가 아닙니다." };
  const { origin, hostname } = new URL(full);
  if (!hostname.endsWith(".supabase.co") && hostname !== "localhost") return { problem: "SUPABASE_URL 이 .supabase.co 로 끝나는 프로젝트 주소가 아닙니다." };
  if (!key) return { problem: "SUPABASE_ANON_KEY 값이 비어 있습니다." };
  if (isSecretKey(key)) return { problem: "SUPABASE_ANON_KEY 에 secret 키가 들어 있습니다. publishable(anon) 키로 바꿔 주세요." };
  return { url: origin, key };
}

export const supabaseStatus = () => checkSupabaseEnv(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
export const supabaseEnv = () => {
  const env = supabaseStatus();
  return env.problem === undefined ? env : null;
};
