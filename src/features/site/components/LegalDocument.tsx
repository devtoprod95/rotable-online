import Link from "next/link";
import { Section } from "@/shared/components/form-ui";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";
import { LEGAL_EFFECTIVE_DATE, type LegalSection } from "@/features/site/domain/legal";

/** 약관·개인정보처리방침 공통 본문. 절마다 번호 카드(Section)로 보여 주고, 맨 아래에 시행일·다른 문서 링크·문의 버튼을 둔다. */
export function LegalDocument({ sections, other }: { sections: LegalSection[]; other: { href: string; label: string } }) {
  return (
    <div className="flex flex-col gap-4">
      {sections.map((section, i) => (
        <Section key={section.title} step={i + 1} title={section.title}>
          <dl className="flex flex-col gap-3 text-sm leading-relaxed text-zinc-600">
            {section.rows.map((row) => (
              <div key={row.label}>
                <dt className="font-bold text-zinc-800">{row.label}</dt>
                <dd>{row.text}</dd>
              </div>
            ))}
          </dl>
        </Section>
      ))}
      <p className="text-center text-sm text-zinc-500">
        시행일 {LEGAL_EFFECTIVE_DATE} ·{" "}
        <Link href={other.href} className="font-semibold text-brand-700 underline underline-offset-2">
          {other.label}
        </Link>
      </p>
      <KakaoSupportButton />
    </div>
  );
}
