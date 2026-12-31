import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/radical-red';
import { BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const DESCRIPTION =
  'Guaranteed encounters for a Pokemon Radical Red Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.';

/** Only the Guaranteed Encounters section, like the Sacred Gold & Storm Silver guide. */
export function RadicalRedGuidePage() {
  usePageMeta({
    title: 'Pokemon Radical Red Nuzlocke Guide & Tracker | Nuzlify',
    description: DESCRIPTION,
    canonical: 'https://nuzlify.com/guides/radical-red',
    ogImage: 'https://nuzlify.com/images/games/radical-red.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Radical Red Nuzlocke Guide',
        description: DESCRIPTION,
        datePublished: '2026-12-30',
        dateModified: '2026-12-30',
        author: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
      },
      buildGuideBreadcrumb('Pokemon Radical Red Nuzlocke Guide', 'radical-red'),
    ],
  });

  return (
    <div style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '100vh' }}>
      <PublicNav />
      <BackToGuides />

      {/* Hero */}
      <section style={{
        textAlign: 'center',
        padding: '48px 24px 32px',
        maxWidth: '800px',
        margin: '0 auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginBottom: '20px' }}>
          <img
            src="/images/games/radical-red.webp"
            alt="Pokemon Radical Red cover art"
            style={{
              width: '180px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
        </div>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Pokemon Radical Red<br />Nuzlocke Guide
        </h1>
      </section>

      {/* Main content */}
      <main style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '0 24px 64px',
      }}>
        <article>
        <StartNuzlockeButton gameVersion="radical-red" />

        <GuaranteedEncounters data={guaranteed} slug="radical-red">
          <Paragraph>
            You get the Old Rod in Viridian City, the Good Rod in Vermilion City, the Super Rod in Fuchsia City and Surf in the Safari Zone. You can finish the Arrokuda setup before you face Erika, well before Surf. You can also buy a Magikarp at the Route 4 Pokemon Center. Do the setup catches in the order shown, because another order can miss.
          </Paragraph>
        </GuaranteedEncounters>
        </article>
      </main>

      <RelatedLinks currentSlug="radical-red" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
