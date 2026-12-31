import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useAsyncSearch } from '../hooks/useAsyncSearch';
import { searchItems, getItemDescriptions } from '../services/trainerService';
import { resolveItemSpriteUrl, hideBrokenImage } from '../utils/spriteResolvers';
import { useKeyChange } from '../hooks/useKeyChange';

interface ItemSearchInputProps {
  value: string;
  onChange: (slug: string) => void;
  placeholder?: string;
  /** The run's game: a hack may have items of its own. */
  gameName?: string | null;
}

function itemSlugToDisplayName(slug: string): string {
  return slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function ItemSearchInput({
  value,
  onChange,
  placeholder = 'Search item...',
  gameName,
}: ItemSearchInputProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [itemDesc, setItemDesc] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  if (useKeyChange(value) && !value) setItemDesc(null);

  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    getItemDescriptions([value], gameName).then(rows => {
      if (!cancelled && rows[0]?.description) setItemDesc(rows[0].description);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [value, gameName]);

  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q), 200);
    return () => window.clearTimeout(t);
  }, [q]);

  const { results, loading } = useAsyncSearch(debouncedQ, focused, () => searchItems(debouncedQ, undefined, gameName));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handlePick = useCallback((slug: string, description?: string | null) => {
    onChange(slug);
    setItemDesc(description ?? null);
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

  if (value) {
    const spriteUrl = resolveItemSpriteUrl(value);
    return (
      <div
        className="ability-tooltip-wrap"
        style={{
          position: 'relative',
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
          cursor: itemDesc ? 'help' : 'default',
        }}
      >
        {spriteUrl && (
          <img src={spriteUrl} alt="" onError={hideBrokenImage} width={16} height={16} style={{ imageRendering: 'pixelated', flexShrink: 0 }} />
        )}
        <span style={{ flex: 1 }}>{itemSlugToDisplayName(value)}</span>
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
        {itemDesc && (
          <div className="ability-tooltip" style={{
            display: 'none',
            position: 'absolute',
            bottom: '100%',
            left: 0,
            marginBottom: 4,
            padding: '6px 10px',
            borderRadius: '6px',
            backgroundColor: isLight ? '#1E293B' : '#F8FAFC',
            color: isLight ? '#F8FAFC' : '#0F172A',
            fontSize: '0.72rem',
            lineHeight: 1.4,
            maxWidth: 260,
            zIndex: 100,
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
            whiteSpace: 'normal',
            pointerEvents: 'none',
          }}>
            {spriteUrl && (
              <img src={spriteUrl} alt="" onError={hideBrokenImage} width={24} height={24} style={{ imageRendering: 'pixelated', display: 'block', marginBottom: 4 }} />
            )}
            {itemDesc}
          </div>
        )}
      </div>
    );
  }

  const showDropdown = focused && (q.length > 0 || results.length > 0 || loading);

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
          {!loading && results.length === 0 && (
            <div style={{ padding: '10px', fontSize: '0.8rem', color: textSecondary }}>
              {q.trim() ? 'No items found.' : 'Type to search for an item.'}
            </div>
          )}
          {!loading && results.map(row => {
            const spriteUrl = resolveItemSpriteUrl(row.name);
            return (
              <div key={row.name} className="ability-tooltip-wrap" style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => handlePick(row.name, row.description)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    width: '100%',
                    textAlign: 'left',
                    padding: '6px 10px',
                    borderRadius: '5px',
                    border: `1px solid ${border}`,
                    background: 'transparent',
                    color: textPrimary,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = isLight ? 'rgba(241,245,249,0.95)' : 'rgba(30,41,59,0.9)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  {spriteUrl && (
                    <img src={spriteUrl} alt="" onError={hideBrokenImage} width={16} height={16} style={{ imageRendering: 'pixelated', flexShrink: 0 }} />
                  )}
                  <span style={{ flex: 1 }}>{itemSlugToDisplayName(row.name)}</span>
                  {row.description && (
                    <span style={{
                      fontSize: '0.65rem',
                      color: textSecondary,
                      maxWidth: '45%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      flexShrink: 1,
                    }}>
                      {row.description}
                    </span>
                  )}
                </button>
                {row.description && (
                  <div className="ability-tooltip" style={{
                    display: 'none',
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: 4,
                    padding: '6px 10px',
                    borderRadius: '6px',
                    backgroundColor: isLight ? '#1E293B' : '#F8FAFC',
                    color: isLight ? '#F8FAFC' : '#0F172A',
                    fontSize: '0.72rem',
                    lineHeight: 1.4,
                    maxWidth: 260,
                    zIndex: 200,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                    whiteSpace: 'normal',
                    pointerEvents: 'none',
                  }}>
                    {spriteUrl && (
                      <img src={spriteUrl} alt="" onError={hideBrokenImage} width={24} height={24} style={{ imageRendering: 'pixelated', display: 'block', marginBottom: 4 }} />
                    )}
                    {row.description}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
