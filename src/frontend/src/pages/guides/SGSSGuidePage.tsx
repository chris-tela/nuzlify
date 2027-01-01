import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TABLE_OF_CONTENTS } from './sgssData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/sacred-gold-storm-silver';
import { BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const SLUG = 'sacred-gold-storm-silver';
const DESCRIPTION =
  'Guaranteed encounters for a Pokemon Sacred Gold or Storm Silver Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.';

/** Only the Guaranteed Encounters section: we don't have the hack's regular trainers. */
export function SGSSGuidePage() {
  usePageMeta({
    title: 'Pokemon Sacred Gold & Storm Silver Nuzlocke Guide & Tracker | Nuzlify',
    description: DESCRIPTION,
    canonical: `https://nuzlify.com/guides/${SLUG}`,
    ogImage: 'https://nuzlify.com/images/games/sacred-gold.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Sacred Gold & Storm Silver Nuzlocke Guide',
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
      buildGuideBreadcrumb('Pokemon Sacred Gold & Storm Silver Nuzlocke Guide', SLUG),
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
          {['sacred-gold', 'storm-silver'].map((img) => (
            <img
              key={img}
              src={`/images/games/${img}.webp`}
              alt={`${img === 'sacred-gold' ? 'Sacred Gold' : 'Storm Silver'} cover art`}
              style={{
                width: '140px',
                height: 'auto',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-lg)',
              }}
            />
          ))}
        </div>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Sacred Gold &amp; Storm Silver<br />Nuzlocke Guide
        </h1>
      </section>

      {/* Main content */}
      <main style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '0 24px 64px',
      }}>
        <article>
        {/* Table of Contents */}
        <nav
          className="card"
          style={{ marginBottom: '32px', padding: '16px 20px' }}
        >
          <div style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.65rem',
            color: 'var(--color-text-secondary)',
            marginBottom: '10px',
            textTransform: 'uppercase',
          }}>
            Contents
          </div>
          <ol style={{
            margin: 0,
            paddingLeft: '20px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '4px 16px',
          }}>
            {TABLE_OF_CONTENTS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  style={{
                    color: 'var(--color-pokemon-primary)',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    lineHeight: 1.8,
                  }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <StartNuzlockeButton gameVersion="sacred-gold" />

        <GuaranteedEncounters data={guaranteed} slug="sacred-gold-storm-silver">
          <Paragraph>
            Each name stands for its whole evolution line. Only lines whose final evolution has a base stat total of
            480 or more are listed, going by the stats in the hack's Complete version.
          </Paragraph>
          <Paragraph>
            The encounters are the same in Sacred Gold and Storm Silver. The setups come before their target in the
            order you can reach them with the rod, Surf or Rock Smash they need.
          </Paragraph>
          <Paragraph>
            Headbutt trees and the Safari Zone aren't covered, because we don't have their tables
            for this hack. Places where the hack's documents disagree about what appears are
            left out too.
          </Paragraph>
        </GuaranteedEncounters>
        </article>
      </main>

      <RelatedLinks currentSlug={SLUG} />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
