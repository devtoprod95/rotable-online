import type { ReactNode } from "react";
import { Brand } from "@/shared/components/Brand";

/**
 * 404·오류처럼 "여기엔 보여 줄 게 없다"를 알리는 전체 화면. 빈 흰 화면 대신 무슨 일인지와 다음 행동을 알려 준다.
 * not-found.tsx, error.tsx 가 함께 쓴다. 훅을 쓰지 않아 서버·클라이언트 어디서든 쓸 수 있다.
 */
export function StatusScreen({
  code,
  title,
  message,
  children,
}: {
  code?:    string;
  title:    string;
  message:  string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
      <Brand size={44} href={null} />
      <div className="card-soft flex w-full flex-col items-center gap-3 rounded-3xl bg-white p-6">
        {code ? <p className="text-5xl font-extrabold text-brand-500">{code}</p> : null}
        <h1 className="text-xl font-extrabold text-zinc-900">{title}</h1>
        <p className="text-sm leading-relaxed text-zinc-500">{message}</p>
        <div className="mt-2 flex w-full flex-col gap-2">{children}</div>
      </div>
    </main>
  );
}
