import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PokemonTypeBadge } from '../../components/PokemonTypeBadge';
import { resolvePokemonSpriteUrl } from '@nuzlify/shared/utils/spriteResolvers';
import { MAP_FOR_GUIDE } from '../../features/publicMaps/guideMaps';

export function BackToGuides() {
  const [searchParams] = useSearchParams();
  const fromGameFiles = searchParams.get('from') === 'game-files';

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '16px 24px 0', display: 'flex', gap: '16px' }}>
      {fromGameFiles && (
        <Link
          to="/game-files"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.85rem',
            color: 'var(--color-text-secondary)',
            textDecoration: 'none',
            transition: 'color 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-pokemon-primary)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
        >
          <span style={{ fontSize: '1rem' }}>&larr;</span> Game Files
        </Link>
      )}
      <Link
        to="/guides"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '0.85rem',
          color: 'var(--color-text-secondary)',
          textDecoration: 'none',
          transition: 'color 0.15s ease',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-pokemon-primary)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
      >
        <span style={{ fontSize: '1rem' }}>&larr;</span> All Guides
      </Link>
    </div>
  );
}

export function SpriteImg({ name, pokeId, size = 48, alt }: { name: string; pokeId: number; size?: number; alt?: string }) {
  const src = resolvePokemonSpriteUrl(name, pokeId);
  return src ? (
    <img
      src={src}
      alt={alt ?? `${name} sprite`}
      width={size}
      height={size}
      style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }}
      loading="lazy"
    />
  ) : null;
}

export function TypeBadgeInline({ type }: { type: string }) {
  return (
    <PokemonTypeBadge
      type={type}
      style={{ fontSize: '0.6rem', padding: '2px 6px', borderRadius: '4px', verticalAlign: 'middle' }}
    />
  );
}

export function StartNuzlockeButton({ gameVersion }: { gameVersion: string }) {
  const navigate = useNavigate();
  return (
    <div style={{ textAlign: 'center', margin: '24px 0 8px' }}>
      <button
        onClick={() => navigate(`/game-files?game=${gameVersion}`)}
        style={{
          padding: '12px 28px',
          backgroundColor: '#9333EA',
          color: '#FFF',
          border: '2px solid #7E22CE',
          borderRadius: 'var(--radius-lg)',
          fontFamily: 'var(--font-pokemon)',
          fontSize: '0.7rem',
          cursor: 'pointer',
          transition: 'background-color 150ms ease, transform 150ms ease',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#7E22CE'; e.currentTarget.style.transform = 'scale(1.03)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#9333EA'; e.currentTarget.style.transform = 'scale(1)'; }}
      >
        Start This Nuzlocke
      </button>
    </div>
  );
}

export function SectionHeading({ id, title, badge, levelCap }: { id: string; title: string; badge?: string; levelCap?: string }) {
  return (
    <div id={id} style={{ scrollMarginTop: '80px', marginTop: '48px', marginBottom: '16px' }}>
      <h2
        style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '0.85rem',
          color: 'var(--color-text-primary)',
          borderBottom: '2px solid var(--color-pokemon-primary)',
          paddingBottom: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        {title}
        {badge && (
          <span style={{
            fontSize: '0.6rem',
            fontFamily: 'var(--font-body)',
            padding: '3px 8px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-pokemon-primary)',
            color: '#FFF',
            fontWeight: 700,
          }}>
            {badge}
          </span>
        )}
        {levelCap && (
          <span style={{
            fontSize: '0.6rem',
            fontFamily: 'var(--font-body)',
            padding: '3px 8px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-secondary)',
            fontWeight: 600,
          }}>
            Cap: {levelCap}
          </span>
        )}
      </h2>
    </div>
  );
}

export function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      borderLeft: '3px solid var(--color-pokemon-primary)',
      padding: '10px 14px',
      margin: '12px 0',
      backgroundColor: 'var(--color-bg-card)',
      borderRadius: '0 var(--radius-md) var(--radius-md) 0',
      fontSize: '0.88rem',
      lineHeight: 1.6,
      color: 'var(--color-text-primary)',
    }}>
      {children}
    </div>
  );
}

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  const handleScroll = useCallback(() => {
    setVisible(window.scrollY > 400);
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  return (
    <button
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      style={{
        position: 'fixed',
        bottom: '32px',
        right: '32px',
        width: '44px',
        height: '44px',
        borderRadius: '50%',
        border: 'none',
        backgroundColor: 'var(--color-pokemon-primary)',
        color: '#FFF',
        fontSize: '1.2rem',
        cursor: 'pointer',
        boxShadow: 'var(--shadow-lg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 0.25s ease',
        zIndex: 50,
      }}
    >
      ↑
    </button>
  );
}

const RELATED_ICON_STROKE = { fill: 'none', stroke: '#fff', strokeWidth: 20, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Round icons in the style of the type icons: a coloured circle with a white glyph. */
const RELATED_ICONS: Record<string, { color: string; glyph: React.ReactNode }> = {
  map: { color: '#0D9488', glyph: <path d="M60 84 L104 64 L152 84 L196 64 V172 L152 192 L104 172 L60 192 Z M104 64 V172 M152 84 V192" style={RELATED_ICON_STROKE} /> },
  calc: { color: '#DC2626', glyph: <path d="M142 48 L76 140 H124 L112 208 L180 112 H132 Z" style={{ fill: '#fff' }} /> },
  guides: { color: '#9333EA', glyph: <path d="M128 82 C108 68 84 64 58 68 V182 C84 178 108 182 128 196 C148 182 172 178 198 182 V68 C172 64 148 68 128 82 Z M128 82 V196" style={RELATED_ICON_STROKE} /> },
  faq: { color: '#2563EB', glyph: <><path d="M98 102 C98 82 112 70 130 70 C150 70 162 84 162 100 C162 124 130 126 130 152" style={RELATED_ICON_STROKE} /><circle cx="130" cy="188" r="14" fill="#fff" /></> },
};

export function RelatedLinks({ currentSlug }: { currentSlug: string }) {
  const mapId = MAP_FOR_GUIDE[currentSlug];
  const links = [
    ...(mapId ? [{ slug: `map-${mapId}`, icon: 'map', label: 'Route map', desc: 'Every route and its wild encounters', path: `/maps/${mapId}` }] : []),
    { slug: 'damage-calculator', icon: 'calc', label: 'Damage calculator', desc: 'Check a fight before you risk a run', path: '/damage-calculator' },
    { slug: 'guides', icon: 'guides', label: 'All guides', desc: 'Nuzlocke guides for every game', path: '/guides' },
    { slug: 'faq', icon: 'faq', label: 'Nuzlocke FAQ', desc: 'Rules, clauses and common questions', path: '/faq' },
  ].filter((l) => l.slug !== currentSlug);

  return (
    <nav aria-label="Related pages" style={{ maxWidth: '800px', margin: '48px auto 0', padding: '0 24px' }}>
      <h2 style={{
        fontFamily: 'var(--font-pokemon)',
        fontSize: '0.85rem',
        color: 'var(--color-text-primary)',
        borderBottom: '2px solid var(--color-pokemon-primary)',
        paddingBottom: '8px',
        margin: '0 0 16px',
      }}>
        Keep exploring
      </h2>
      <ul style={{
        listStyle: 'none',
        padding: 0,
        margin: 0,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '12px',
      }}>
        {links.map((l) => {
          const { color, glyph } = RELATED_ICONS[l.icon];
          return (
            <li key={l.slug} style={{ display: 'flex' }}>
              <Link
                to={l.path}
                className="card"
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 14px',
                  textDecoration: 'none',
                  color: 'var(--color-text-primary)',
                }}
              >
                <svg viewBox="0 0 256 256" width={36} height={36} aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
                  <circle cx="128" cy="128" r="128" fill={color} />
                  {glyph}
                </svg>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem' }}>{l.label}</span>
                  <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-text-secondary)', lineHeight: 1.4, marginTop: '2px' }}>{l.desc}</span>
                </span>
                <span aria-hidden="true" style={{ color: 'var(--color-text-secondary)', fontSize: '1.1rem' }}>›</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Paragraph({ children }: { children: React.ReactNode }) {
  return (
    <p style={{
      fontSize: '0.92rem',
      lineHeight: 1.7,
      color: 'var(--color-text-primary)',
      margin: '10px 0',
    }}>
      {children}
    </p>
  );
}
