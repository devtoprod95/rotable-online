import type { Metadata } from "next";

export const metadata: Metadata = { title: "매칭 결과" };

const GROUPS = [
  { title: "새로 도착한 소개", body: "소개받은 분의 프로필을 보고 OK 여부를 알려 주세요." },
  { title: "답을 기다리는 중", body: "내가 OK 한 뒤 상대의 답을 기다리는 분들이에요." },
  { title: "서로 OK", body: "두 분 모두 마음이 맞은 분들이에요. 매칭권으로 만남을 이어 가요." },
];

export default function MatchesPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">매칭 결과</h1>
      {GROUPS.map((group) => (
        <section key={group.title} className="card-soft rounded-3xl bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900">{group.title}</h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">0</span>
          </div>
          <p className="mt-1 text-sm text-zinc-500">{group.body}</p>
          <p className="mt-4 rounded-2xl bg-zinc-50 py-6 text-center text-sm text-zinc-400">아직 없어요</p>
        </section>
      ))}
    </>
  );
}
