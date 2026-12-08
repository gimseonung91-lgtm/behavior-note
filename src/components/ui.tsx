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

/** 입력하는 화면마다 같은 문구로 보여 준다. */
export const PrivacyNotice = () => (
  <div role="note" className="notice">
    <strong>개인정보를 입력하면 유출될 수 있습니다. 개인정보 관리에 반드시 신경 써 주세요.</strong>
    <ul className="mt-1 list-disc pl-5 text-[15px]">
      <li>학생은 별칭으로만 적으세요. 별칭은 이름이나 별명에서 따오지 마세요.</li>
      <li>학생·보호자·교사의 이름, 학교명, 연락처, 생년월일, 주소, 진단서 내용을 적지 마세요.</li>
      <li>드문 사건이나 가족 사정처럼, 읽는 사람이 어떤 학생인지 알아챌 수 있는 내용도 빼 주세요.</li>
      <li>별칭으로 적어도 개인정보가 될 수 있습니다. 쓰기 전에 학교 규정과 필요한 동의를 확인하세요. 별칭과 이름을 짝지은 표는 앱에 적지 말고, 인쇄한 보고서와 따로 보관하세요.</li>
      <li>자동 점검은 개인정보를 모두 찾아내지 못합니다. 저장하기 전에 직접 한 번 더 확인하세요.</li>
    </ul>
  </div>
);
