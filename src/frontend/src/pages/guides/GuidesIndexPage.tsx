import { Link } from 'react-router-dom';
import { usePageMeta } from '../../hooks/usePageMeta';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { GUIDES, type GuideEntry } from './guideList';

function GuideCard({ guide }: { guide: GuideEntry }) {
  return (
    <Link
      to={guide.path}
      style={{ textDecoration: 'none', display: 'block' }}
    >
      <div
        className="card"
        style={{
          padding: '0',
          overflow: 'hidden',
          transition: 'transform 0.2s ease, box-shadow 0.2s ease',
          cursor: 'pointer',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-4px)';
          e.currentTarget.style.boxShadow = '0 8px 24px rgba(147, 51, 234, 0.25)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = 'none';
        }}
      >
        {/* Cover art */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '8px',
          padding: '16px',
          backgroundColor: 'var(--color-bg-light)',
          borderBottom: '1px solid var(--color-border)',
          height: '124px',
          boxSizing: 'border-box',
        }}>
          {guide.images.map((img) => (
            <img
              key={img}
              src={img}
              alt=""
              style={{
                // Same height cap for every cover so tall and wide box art
                // read at a similar size; pairs also split the width.
                width: 'auto',
                height: 'auto',
                maxHeight: '92px',
                maxWidth: guide.images.length > 1 ? 'min(80px, calc(50% - 4px))' : '124px',
                minWidth: 0,
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
              }}
              loading="lazy"
            />
          ))}
        </div>

        {/* Info */}
        <div style={{ padding: '14px 16px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.72rem',
            color: 'var(--color-text-primary)',
            marginBottom: '8px',
            lineHeight: 1.4,
          }}>
            {guide.title}
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: 'auto' }}>
            <span style={{
              fontSize: '0.65rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-pokemon-primary)',
              color: '#FFF',
            }}>
              {guide.generation}
            </span>
            <span style={{
              fontSize: '0.65rem',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-bg-light)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)',
            }}>
              {guide.region}
            </span>
            {guide.badge && (
              <span style={{
                fontSize: '0.65rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: '#E74C3C',
                color: '#FFF',
              }}>
                {guide.badge}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export function GuidesIndexPage() {
  usePageMeta({
    title: 'Nuzlocke Guides | Nuzlify',
    description:
      'Complete Nuzlocke guides for every mainline Pokemon game and popular ROM hacks. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and route-by-route encounter data.',
    canonical: 'https://nuzlify.com/guides',
    ogImage: 'https://nuzlify.com/cover.png',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Nuzlocke Guides',
        description: 'Complete Nuzlocke guides for every mainline Pokemon game, with guaranteed encounters, key encounters and boss teams.',
        publisher: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: GUIDES.map((guide, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `https://nuzlify.com${guide.path}`,
        })),
      },
    ],
  });

  return (
    <div style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '100vh' }}>
      <PublicNav />

      {/* Hero */}
      <section style={{
        textAlign: 'center',
        padding: '48px 24px 16px',
        maxWidth: '800px',
        margin: '0 auto',
      }}>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1.1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Nuzlocke Guides
        </h1>
        <p style={{
          fontSize: '0.95rem',
          color: 'var(--color-text-secondary)',
          maxWidth: '560px',
          margin: '0 auto',
          lineHeight: 1.6,
        }}>
          Full-fledged guides for every game supported!
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
          <Link
            to="/"
            style={{
              padding: '8px 20px',
              fontSize: '0.75rem',
              fontFamily: 'var(--font-pokemon)',
              color: 'var(--color-text-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              textDecoration: 'none',
              transition: 'border-color 150ms ease, color 150ms ease',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)'; e.currentTarget.style.color = 'var(--color-text-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
          >
            &larr; Home
          </Link>
          <Link
            to="/login"
            style={{
              padding: '8px 20px',
              fontSize: '0.75rem',
              fontFamily: 'var(--font-pokemon)',
              color: '#FFF',
              backgroundColor: '#9333EA',
              border: '2px solid #7E22CE',
              borderRadius: 'var(--radius-lg)',
              textDecoration: 'none',
              transition: 'background-color 150ms ease, transform 150ms ease',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#7E22CE'; e.currentTarget.style.transform = 'scale(1.03)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#9333EA'; e.currentTarget.style.transform = 'scale(1)'; }}
          >
            Start Tracking
          </Link>
        </div>
      </section>

      {/* Guide grid */}
      <main style={{
        maxWidth: '900px',
        margin: '0 auto',
        padding: '24px 24px 64px',
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: '16px',
        }}>
          {GUIDES.map((guide) => (
            <GuideCard key={guide.path} guide={guide} />
          ))}
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
