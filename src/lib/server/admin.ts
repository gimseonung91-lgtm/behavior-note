import "server-only";
import { createClient, type User } from "@supabase/supabase-js";
import { flagsOf, generatePassword, toEmail, toLoginId, type Account, type AccountAction } from "../accounts";
import { supabaseEnv } from "../env";
import { ApiError } from "./http";
import { requireUser } from "./supabase";

/**
 * secret 키는 RLS 를 우회하므로 이 파일에서 계정 관리(auth.admin)에만 쓴다.
 * 클라이언트를 밖으로 내보내지 않아 다른 코드가 이 키로 학생 기록을 읽을 수 없다.
 */
function authAdmin() {
  const env = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!env || !secret) throw new ApiError(503, "회원 기능이 아직 설정되지 않았습니다. 관리자에게 문의해 주세요.", { code: "admin_unconfigured" });
  return createClient(env.url, secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }).auth.admin;
}

const fail = (error: { code?: string; status?: number } | null): void => {
  if (!error) return;
  if (error.code === "email_exists" || error.code === "user_already_exists") throw new ApiError(409, "이미 있는 아이디입니다. 다른 아이디를 써 주세요.");
  if (error.status === 404) throw new ApiError(404, "계정을 찾을 수 없습니다.");
  console.error("[admin]", error.status, error.code);
  throw new ApiError(502, "계정 서버가 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
};

const toAccount = (u: User): Account => ({ id: u.id, login: toLoginId(u.email), created_at: u.created_at, last_sign_in_at: u.last_sign_in_at ?? null, ...flagsOf(u) });

/** 탭을 숨기는 것과 별개로 모든 관리자 API 가 매번 서버에서 권한을 다시 확인한다. */
export async function requireAdmin() {
  const { user } = await requireUser();
  if (!flagsOf(user).admin) throw new ApiError(403, "관리자만 사용할 수 있습니다.");
  return user;
}

export async function listAccounts(): Promise<Account[]> {
  const admin = authAdmin();
  const users: User[] = [];
  for (let page = 1, more = true; more; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 1000 });
    fail(error);
    users.push(...data.users);
    more = data.users.length === 1000;
  }
  return users.map(toAccount).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

const weak = (error: { code?: string } | null) => {
  if (error?.code === "weak_password") throw new ApiError(400, "추측하기 쉬운 비밀번호입니다. 다른 비밀번호를 정해 주세요.");
};

/** 회원가입. 권한은 서버가 정하며 요청 값으로 바꿀 수 없다. */
export async function createMember(login: string, password: string) {
  const { error } = await authAdmin().createUser({ email: toEmail(login), password, email_confirm: true, app_metadata: { role: "teacher", agreed_at: new Date().toISOString() } });
  weak(error);
  fail(error);
}

/** 여러 사람이 함께 쓸 빈 계정. 회원의 기록이 공유되지 않도록 기존 계정을 바꾸지 않고 항상 새로 만든다. */
export async function createDemo() {
  const login = `demo-${generatePassword(6).toLowerCase()}`;
  const password = generatePassword();
  fail((await authAdmin().createUser({ email: toEmail(login), password, email_confirm: true, app_metadata: { role: "teacher", shared: true } })).error);
  return { login, password };
}

/** 관리자가 자신이나 다른 관리자를 잠그거나 지우거나 가로챌 수 없게 한다. */
async function findMember(admin: ReturnType<typeof authAdmin>, id: string) {
  const { data, error } = await admin.getUserById(id);
  fail(error);
  const target = data.user!;
  if (flagsOf(target).admin) throw new ApiError(403, "관리자 계정은 여기에서 바꿀 수 없습니다.");
  return target;
}

export async function deleteAccount(id: string, confirm: string) {
  const admin = authAdmin();
  const target = await findMember(admin, id);
  if (confirm !== toLoginId(target.email)) throw new ApiError(400, "입력한 아이디가 삭제할 회원과 다릅니다.");
  fail((await admin.deleteUser(id)).error);
}

export async function changeAccount(id: string, action: AccountAction) {
  const admin = authAdmin();
  const target = await findMember(admin, id);
  const flags = flagsOf(target);
  if (action === "reset") {
    const password = generatePassword();
    fail((await admin.updateUserById(id, { password, app_metadata: { must_change_password: !flags.shared } })).error);
    return { login: toLoginId(target.email), password };
  }
  const disabled = action === "disable";
  // disabled 는 이미 로그인한 화면까지 바로 막고, ban 은 새 로그인과 토큰 갱신을 막는다.
  fail((await admin.updateUserById(id, { ban_duration: disabled ? "876000h" : "none", app_metadata: { disabled } })).error);
  return { login: toLoginId(target.email) };
}

/** 본인 확인이 끝난 사용자의 계정과 모든 자료를 지운다. */
export async function deleteOwnAccount(id: string) {
  fail((await authAdmin().deleteUser(id)).error);
}

/** 본인 확인이 끝난 사용자의 비밀번호를 바꾸고 변경 요구를 함께 푼다. */
export async function setOwnPassword(id: string, password: string) {
  const { error } = await authAdmin().updateUserById(id, { password, app_metadata: { must_change_password: false } });
  weak(error);
  fail(error);
}
