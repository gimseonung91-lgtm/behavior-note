"use client";
import { useEffect, useState } from "react";

export class RequestError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

/** 로그인 상태가 바뀌면 페이지를 새로 연다. 미리 읽어 둔 화면과 앞사람의 내용이 남지 않는다. */
export const reopen = (path: "/login" | "/account" | "/students") => window.location.replace(new URL(path, window.location.origin));

/** 공통 요청 함수. 이름 의심 경고(409)는 교사에게 확인받고 한 번만 다시 보낸다. */
export async function api<T = unknown>(url: string, init: { method?: string; body?: object } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: init.method ?? "GET", headers: init.body ? { "Content-Type": "application/json" } : undefined, body: init.body ? JSON.stringify(init.body) : undefined });
  } catch {
    throw new RequestError("인터넷 연결을 확인한 뒤 다시 시도해 주세요.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data as T;
  if (data.code === "name_suspect" && init.body && !("confirmNames" in init.body && init.body.confirmNames)) {
    if (window.confirm(`${data.error}\n\n실제 이름이 아니면 [확인]을 눌러 계속하세요.\n이름이면 [취소]를 누르고 지워 주세요.`)) return api<T>(url, { ...init, body: { ...init.body, confirmNames: true } });
    throw new RequestError("이름을 지운 뒤 다시 시도해 주세요.", 409, "name_suspect");
  }
  if (res.status === 401 && window.location.pathname !== "/login") reopen("/login");
  if (data.code === "password_change_required" && window.location.pathname !== "/account") reopen("/account");
  throw new RequestError(data.error ?? "요청을 처리하지 못했습니다.", res.status, data.code);
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "알 수 없는 문제가 생겼습니다.");

/** 주소가 바뀌면 다시 읽는다. */
export function useApi<T>(url: string) {
  const [state, setState] = useState<{ url: string; data?: T; error?: string }>({ url });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    api<T>(url).then((data) => alive && setState({ url, data }), (e) => alive && setState({ url, error: messageOf(e) }));
    return () => { alive = false; };
  }, [url, tick]);
  const now = state.url === url ? state : { url };
  return { data: now.data, error: now.error, loading: !now.data && !now.error, reload: () => setTick((t) => t + 1), setData: (data: T) => setState({ url, data }) };
}
