import { useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { PokemonTypeBadge } from '../PokemonTypeBadge';
import type { DamageResult } from '@nuzlify/shared/utils/damageCalc';
import type { TrainerMoveDetail } from '@nuzlify/shared/types/trainer';
import { formatDamageRange, getKOLabel, getOffensiveColor, getDefensiveColor } from '@nuzlify/shared/utils/damageCalc';

interface MoveResultRowProps {
  result: DamageResult;
  perspective: 'offensive' | 'defensive';
  detail?: TrainerMoveDetail;
}

const COLOR_MAP = {
  green: 'var(--color-hp-green)',
  yellow: 'var(--color-hp-yellow)',
  red: 'var(--color-hp-red)',
  gray: 'var(--color-text-secondary)',
};

export function MoveResultRow({ result, perspective, detail }: MoveResultRowProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [showDescription, setShowDescription] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const color = perspective === 'offensive'
    ? getOffensiveColor(result)
    : getDefensiveColor(result);

  const koLabel = getKOLabel(result);
  const damageRange = formatDamageRange(result);

  const typeName = detail?.type_name ?? 'unknown';
  const typeBorderColor = `var(--color-type-${typeName})`;
  const powerLabel = detail?.power != null ? String(detail.power) : '-';
  const ppLabel = detail?.pp != null ? String(detail.pp) : '-';
  const damageClassLabel = detail?.damage_class?.trim().toLowerCase() || '-';
  const description = detail?.effect || 'No description available.';
  const showTooltip = isHovered || showDescription;
  const hasDetail = !!detail;

  const moveName = result.moveName
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return (
    <div
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onPointerUp={(event) => {
        if (event.pointerType === 'touch') {
          setShowDescription((prev) => !prev);
        }
      }}
      style={{
        position: 'relative',
        border: hasDetail ? `2px solid ${typeBorderColor}` : `1px solid ${isLight ? '#E2E8F0' : '#374151'}`,
        borderRadius: '8px',
        backgroundColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.9)',
        padding: '8px',
        marginBottom: '6px',
        cursor: 'pointer',
        overflow: 'visible',
      }}
    >
      {/* Row 1: Move name + damage result + KO label */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        minWidth: 0,
      }}>
        <span style={{
          fontSize: '0.78rem',
          fontWeight: 700,
          color: isLight ? '#0F172A' : '#F8FAFC',
          minWidth: 0,
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
          flex: 1,
        }}>
          {moveName}
        </span>
        {!result.isStatus && (
          <span style={{
            fontSize: '0.82rem',
            fontWeight: 700,
            color: COLOR_MAP[color],
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}>
            {damageRange}
          </span>
        )}
        <span style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          color: COLOR_MAP[color],
          flexShrink: 0,
          minWidth: '36px',
          textAlign: 'right',
          whiteSpace: 'nowrap',
        }}>
          {koLabel}
        </span>
      </div>

      {/* Row 2: Type badge + PP, Power, Class */}
      {hasDetail && (
        <div style={{
          marginTop: 4,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}>
          {detail?.type_name && (
            <PokemonTypeBadge
              type={detail.type_name}
              style={{
                fontSize: '0.52rem',
                padding: '2px 6px',
                borderRadius: '4px',
                flexShrink: 0,
              }}
            />
          )}
          <span style={{ fontSize: '0.68rem', color: isLight ? '#1D4ED8' : '#93C5FD' }}>
            PP {ppLabel}
          </span>
          <span style={{ fontSize: '0.68rem', color: isLight ? '#B45309' : '#FCD34D' }}>
            PWR {powerLabel}
          </span>
          <span style={{ fontSize: '0.62rem', color: '#94A3B8', textTransform: 'lowercase' }}>
            {damageClassLabel}
          </span>
        </div>
      )}

      {/* Tooltip: description on hover */}
      {showTooltip && hasDetail && (
        <div style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 'calc(100% + 6px)',
          zIndex: 50,
          padding: '8px 10px',
          border: '1px solid #64748B',
          borderRadius: '8px',
          backgroundColor: isLight ? '#FFFFFF' : '#0B1220',
          boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
          fontSize: '0.7rem',
          lineHeight: 1.4,
          color: isLight ? '#334155' : '#CBD5E1',
          pointerEvents: 'none',
        }}>
          {description}
        </div>
      )}
    </div>
  );
}
