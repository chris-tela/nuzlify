import { useCallback, useEffect, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useAsyncSearch } from '@nuzlify/shared/hooks/useAsyncSearch';
import { searchTrainerMoves } from '@nuzlify/shared/services/trainerService';
import { moveSlugToDisplayName } from '@nuzlify/shared/utils/damageCalc';
import { PokemonTypeBadge } from '../PokemonTypeBadge';
import type { GenerationNum } from '@smogon/calc';
import { useKeyChange } from '@nuzlify/shared/hooks/useKeyChange';

interface MovePickerModalProps {
  open: boolean;
  onClose: () => void;
  onPick: (moveDbName: string) => void;
  generation: GenerationNum;
  /** Adds a rom hack's own moves to the results. */
  gameName?: string | null;
  excludeNames?: string[];
}

export function MovePickerModal({
  open,
  onClose,
  onPick,
  generation,
  gameName,
  excludeNames = [],
}: MovePickerModalProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  // Start from a blank search every time the modal opens.
  if (useKeyChange(open) && open) {
    setQ('');
    setDebouncedQ('');
  }

  const excludeSig = excludeNames.join('\x1e');

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setDebouncedQ(q), 250);
    return () => window.clearTimeout(t);
  }, [q, open]);

  const { results, loading, failed } = useAsyncSearch(
    `${generation}\x1f${gameName ?? ''}\x1f${excludeSig}\x1f${debouncedQ}`,
    open,
    async () => {
      const rows = await searchTrainerMoves(debouncedQ, generation, undefined, gameName);
      const ex = new Set(excludeSig.split('\x1e').map(n => n.trim().toLowerCase()).filter(Boolean));
      return rows.filter(r => !ex.has(r.name.toLowerCase()));
    },
  );
  const err = failed ? 'Could not load moves' : null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handlePick = useCallback(
    (name: string) => {
      onPick(name);
      onClose();
    },
    [onPick, onClose],
  );

  if (!open) return null;

  const textPrimary = isLight ? '#0F172A' : '#F8FAFC';
  const textSecondary = isLight ? '#64748B' : '#94A3B8';
  const border = isLight ? '#E2E8F0' : '#374151';
  const rowHover = isLight ? 'rgba(241,245,249,0.95)' : 'rgba(30,41,59,0.9)';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '18px',
          maxHeight: 'min(480px, 85vh)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1rem', color: textPrimary }}>Add move</h2>
          <button
            type="button"
            className="button-secondary"
            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
        <p style={{ margin: 0, fontSize: '0.78rem', color: textSecondary }}>
          Search matches spaces and hyphens the same (e.g. &quot;vice grip&quot; finds Vice Grip).
        </p>
        <input
          type="text"
          className="input"
          autoFocus
          placeholder="Search moves..."
          value={q}
          onChange={e => setQ(e.target.value)}
          style={{ width: '100%', padding: '10px 12px' }}
        />
        {err && (
          <div style={{ fontSize: '0.85rem', color: 'var(--color-hp-red)' }}>{err}</div>
        )}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            border: `1px solid ${border}`,
            borderRadius: 'var(--radius-sm)',
            padding: 5,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {loading && (
            <div style={{ padding: '14px', fontSize: '0.85rem', color: textSecondary }}>Loading…</div>
          )}
          {!loading && results.length === 0 && (
            <div style={{ padding: '14px', fontSize: '0.85rem', color: textSecondary }}>
              {debouncedQ.trim()
                ? 'No moves match that search.'
                : 'No moves to list. Try a search, or select a game on the calculator so the move list matches your version.'}
            </div>
          )}
          {!loading &&
            results.map(row => {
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
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: typeColor ? `1.5px solid ${typeColor}` : `1px solid ${border}`,
                  background: typeColor
                    ? (isLight
                      ? `color-mix(in srgb, ${typeColor} 12%, transparent)`
                      : `color-mix(in srgb, ${typeColor} 18%, transparent)`)
                    : 'transparent',
                  color: textPrimary,
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                  flexShrink: 0,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = typeColor
                    ? (isLight
                      ? `color-mix(in srgb, ${typeColor} 25%, transparent)`
                      : `color-mix(in srgb, ${typeColor} 30%, transparent)`)
                    : rowHover;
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
                      fontSize: '0.5rem',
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
      </div>
    </div>
  );
}
