import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "로그인 | ROTABLE ONLINE" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-12">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">로그인</h1>
      <LoginForm />
    </main>
  );
}
