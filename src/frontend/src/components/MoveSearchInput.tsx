import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useAsyncSearch } from '@nuzlify/shared/hooks/useAsyncSearch';
import { searchTrainerMoves } from '@nuzlify/shared/services/trainerService';
import { moveSlugToDisplayName } from '@nuzlify/shared/utils/damageCalc';
import { PokemonTypeBadge } from './PokemonTypeBadge';

interface MoveSearchInputProps {
  value: string;
  onChange: (slug: string) => void;
  generation: number;
  /** Adds a rom hack's own moves to the results. */
  gameName?: string | null;
  placeholder?: string;
  excludeNames?: string[];
}

/**
 * Inline move search input with type-colored dropdown results.
 * Replaces a plain text input — shows a dropdown as you type.
 */
export function MoveSearchInput({
  value,
  onChange,
  generation,
  gameName,
  placeholder = 'Search move...',
  excludeNames = [],
}: MoveSearchInputProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const excludeSig = excludeNames.join('\x1e');

  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 200);
    return () => window.clearTimeout(t);
  }, [q]);

  const { results, loading } = useAsyncSearch(
    `${generation}\x1f${gameName ?? ''}\x1f${excludeSig}\x1f${debouncedQ}`,
    focused,
    async () => {
      const rows = await searchTrainerMoves(debouncedQ, generation, undefined, gameName);
      const ex = new Set(excludeSig.split('\x1e').map(n => n.trim().toLowerCase()).filter(Boolean));
      return rows.filter(r => !ex.has(r.name.toLowerCase()));
    },
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handlePick = useCallback((slug: string) => {
    onChange(slug);
    setQ('');
    setFocused(false);
  }, [onChange]);

  const handleClear = useCallback(() => {
    onChange('');
    setQ('');
  }, [onChange]);

  const textPrimary = isLight ? '#0F172A' : '#F8FAFC';
  const textSecondary = isLight ? '#64748B' : '#94A3B8';
  const border = isLight ? '#E2E8F0' : '#374151';
  const dropdownBg = isLight ? '#FFFFFF' : '#1E293B';

  // If a move is selected, show it as a type-colored chip
  if (value) {
    // We don't have type_name cached here, so show as a neutral chip
    // that can be cleared
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderRadius: '6px',
          border: `1px solid ${border}`,
          backgroundColor: isLight ? 'rgba(248,250,252,0.95)' : 'rgba(15,23,42,0.9)',
          fontSize: '0.85rem',
          fontWeight: 600,
          color: textPrimary,
        }}
      >
        <span style={{ flex: 1 }}>{moveSlugToDisplayName(value)}</span>
        <button
          type="button"
          onClick={handleClear}
          style={{
            background: 'none',
            border: 'none',
            color: textSecondary,
            cursor: 'pointer',
            fontSize: '0.9rem',
            padding: '0 2px',
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>
    );
  }

  const showDropdown = focused && (results.length > 0 || loading);

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <input
        type="text"
        className="input"
        value={q}
        onChange={e => setQ(e.target.value)}
        onFocus={() => setFocused(true)}
        placeholder={placeholder}
        style={{ width: '100%', padding: '8px 10px' }}
      />
      {showDropdown && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          zIndex: 100,
          maxHeight: 220,
          overflowY: 'auto',
          border: `1px solid ${border}`,
          borderRadius: '6px',
          backgroundColor: dropdownBg,
          boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          marginTop: 4,
          padding: 4,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}>
          {loading && (
            <div style={{ padding: '10px', fontSize: '0.8rem', color: textSecondary }}>Loading...</div>
          )}
          {!loading && results.map(row => {
            const typeColor = row.type_name ? `var(--color-type-${row.type_name})` : undefined;
            return (
              <button
                key={row.name}
                type="button"
                onClick={() => handlePick(row.name)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  textAlign: 'left',
                  padding: '6px 10px',
                  borderRadius: '5px',
                  border: typeColor ? `1.5px solid ${typeColor}` : `1px solid ${border}`,
                  background: typeColor
                    ? (isLight
                      ? `color-mix(in srgb, ${typeColor} 12%, transparent)`
                      : `color-mix(in srgb, ${typeColor} 18%, transparent)`)
                    : 'transparent',
                  color: textPrimary,
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = typeColor
                    ? (isLight
                      ? `color-mix(in srgb, ${typeColor} 25%, transparent)`
                      : `color-mix(in srgb, ${typeColor} 30%, transparent)`)
                    : (isLight ? 'rgba(241,245,249,0.95)' : 'rgba(30,41,59,0.9)');
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = typeColor
                    ? (isLight
                      ? `color-mix(in srgb, ${typeColor} 12%, transparent)`
                      : `color-mix(in srgb, ${typeColor} 18%, transparent)`)
                    : 'transparent';
                }}
              >
                <span style={{ flex: 1 }}>{moveSlugToDisplayName(row.name)}</span>
                {row.type_name && (
                  <PokemonTypeBadge
                    type={row.type_name}
                    style={{
                      fontSize: '0.48rem',
                      padding: '1px 5px',
                      borderRadius: '3px',
                      flexShrink: 0,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
