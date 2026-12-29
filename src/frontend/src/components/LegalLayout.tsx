/** Shared layout for the privacy, support and account deletion pages (text in data/legal.json). */
import type { ReactNode } from 'react';
import { usePageMeta } from '../hooks/usePageMeta';
import { PublicNav } from './PublicNav';

interface LegalText {
  title: string;
  updated?: string;
  intro: string;
  sections: { heading: string; items: string[] }[];
}

const legalHeadingStyle = { fontFamily: 'var(--font-pokemon)', color: 'var(--color-text-primary)', lineHeight: 1.6 };

export const LegalHeading = ({ children }: { children: ReactNode }) => (
  <h2 style={{ ...legalHeadingStyle, fontSize: '0.85rem', marginTop: '32px' }}>{children}</h2>
);

export function LegalLayout({ text, path, children }: { text: LegalText; path: string; children?: ReactNode }) {
  usePageMeta({
    title: `${text.title} | Nuzlify`,
    description: text.intro,
    canonical: `https://nuzlify.com${path}`,
  });
  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--color-bg-light)', padding: '40px 20px' }}>
      <PublicNav />
      <main style={{ maxWidth: '720px', margin: '0 auto', color: 'var(--color-text-primary)', lineHeight: 1.6 }}>
        <h1 style={{ ...legalHeadingStyle, fontSize: '1.2rem' }}>{text.title}</h1>
        {text.updated && <p style={{ color: 'var(--color-text-secondary)' }}>Last updated {text.updated}</p>}
        <p>{text.intro}</p>
        {text.sections.map((section) => (
          <section key={section.heading}>
            <LegalHeading>{section.heading}</LegalHeading>
            <ul style={{ paddingLeft: '20px' }}>
              {section.items.map((item) => <li key={item} style={{ marginBottom: '8px' }}>{item}</li>)}
            </ul>
          </section>
        ))}
        {children}
      </main>
    </div>
  );
}
