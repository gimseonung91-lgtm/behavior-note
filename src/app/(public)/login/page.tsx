import type { Metadata } from "next";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "로그인" };
export default function Page() {
  return <LoginForm />;
}
