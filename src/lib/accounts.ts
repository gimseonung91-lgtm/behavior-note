import { z } from "zod";

/** Supabase 는 이메일로 로그인하므로 아이디 뒤에 이 주소를 붙인다. 실제 메일함은 없고 메일을 보내지도 않는다. */
const DOMAIN = "@behavior-note.vercel.app";
export const toEmail = (login: string) => (login.includes("@") ? login.trim() : `${login.trim().toLowerCase()}${DOMAIN}`);
export const toLoginId = (email = "") => (email.endsWith(DOMAIN) ? email.slice(0, -DOMAIN.length) : email);

/** 권한 정보는 본인이 바꿀 수 없는 app_metadata 에만 둔다. user_metadata 는 본인이 고칠 수 있어 쓰지 않는다. */
export interface AccountFlags { admin: boolean; shared: boolean; disabled: boolean; mustChange: boolean }
export const flagsOf = (u: { app_metadata?: Record<string, unknown> }): AccountFlags => {
  const m = u.app_metadata ?? {};
  return { admin: m.role === "admin", shared: m.shared === true, disabled: m.disabled === true, mustChange: m.must_change_password === true };
};

export interface Account extends AccountFlags { id: string; login: string; created_at: string; last_sign_in_at: string | null }

const loginId = z.string().trim().toLowerCase()
  .regex(/^[a-z][a-z0-9_-]{3,19}$/, "아이디는 영문자로 시작하는 4~20자의 영문·숫자·-·_ 로 만들어 주세요.")
  .refine((v) => !/[0-9]{5}/.test(v), "생일이나 전화번호로 보일 수 있어 숫자를 5개 이상 이어 쓸 수 없습니다.")
  .refine((v) => !/^(admin|root|system|manager|operator|support)/.test(v), "운영자로 오해할 수 있는 아이디는 쓸 수 없습니다.");
const newPassword = z.string().min(12, "비밀번호는 12자 이상이어야 합니다.").max(72, "비밀번호는 72자 이하여야 합니다.");

export const signupSchema = z.object({
  login: loginId,
  password: newPassword,
  privacy: z.literal(true, "개인정보 안내에 동의해 주세요."),
  adult: z.literal(true, "만 18세 이상의 교사나 교육 관계자만 가입할 수 있습니다."),
}).refine((v) => !v.password.toLowerCase().includes(v.login), { message: "비밀번호에 아이디를 넣을 수 없습니다.", path: ["password"] });
export const withdrawSchema = z.object({ password: z.string().min(1, "비밀번호를 입력해 주세요.").max(200) });
export const deleteAccountSchema = z.object({ confirm: z.string().trim().min(1, "삭제할 아이디를 입력해 주세요.").max(200) });
export type AccountAction = z.infer<typeof accountActionSchema>["action"];
export const accountActionSchema = z.object({ action: z.enum(["reset", "disable", "enable"]) });
export const passwordSchema = z.object({
  current: z.string().min(1, "지금 비밀번호를 입력해 주세요.").max(200),
  next: newPassword,
}).refine((v) => v.current !== v.next, { message: "지금과 다른 비밀번호를 정해 주세요.", path: ["next"] });

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 헷갈리는 0·O·1·l·I·i·o 제외

/** 암호학적 난수로 16자 비밀번호를 만든다. 나머지 연산의 치우침을 막기 위해 범위를 넘는 값은 버린다. */
export function generatePassword(length = 16): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < length) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length];
  return out;
}
