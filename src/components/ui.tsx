import type { ReactNode } from "react";

export const PageTitle = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>{children && <p className="mt-1 max-w-2xl text-muted">{children}</p>}</div>
    {action}
  </div>
);

export const Loading = ({ text = "불러오는 중입니다" }: { text?: string }) => <p role="status" className="py-10 text-center text-muted">{text}…</p>;

export const ErrorBox = ({ message, onRetry }: { message?: string; onRetry?: () => void }) =>
  message ? <div role="alert" className="alert flex flex-wrap items-center justify-between gap-3"><span>{message}</span>{onRetry && <button type="button" className="btn" onClick={onRetry}>다시 시도</button>}</div> : null;

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Partial<Record<T, string | { label: string }>>; onChange: (v: T) => void }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {(Object.entries(options) as [T, string | { label: string }][]).map(([k, v]) => <option key={k} value={k}>{typeof v === "string" ? v : v.label}</option>)}
      </select>
    </label>
  );
}

export const Area = ({ label, hint, value, onChange, rows = 3, max = 500, required, tone = "" }: { label: string; hint?: string; value: string; onChange: (v: string) => void; rows?: number; max?: number; required?: boolean; tone?: string }) => (
  <label className="block">
    <span className={`label ${tone}`}>{label}{required && " *"}</span>
    <textarea className="field" rows={rows} maxLength={max} required={required} value={value} onChange={(e) => onChange(e.target.value)} />
    {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
  </label>
);
