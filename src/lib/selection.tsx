"use client";

import { createContext, useContext, useState } from "react";

type Selection = { student: string; month: string };
const Context = createContext<{ selection: Selection; setSelection: (value: Selection) => void }>({ selection: { student: "", month: "" }, setSelection: () => {} });

export const validStudent = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const validMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export function selectedPath(path: "/records" | "/reports", selection: Selection) {
  const query = new URLSearchParams();
  if (validStudent(selection.student)) query.set("student", selection.student);
  if (validMonth(selection.month)) query.set("month", selection.month);
  return `${path}${query.size ? `?${query}` : ""}`;
}
export function SelectionProvider({ children }: { children: React.ReactNode }) {
  const [selection, setSelection] = useState<Selection>({ student: "", month: "" });
  return <Context.Provider value={{ selection, setSelection }}>{children}</Context.Provider>;
}
export function useSelection() {
  return useContext(Context);
}
