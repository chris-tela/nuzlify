import { useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import type { BoostsState } from '@nuzlify/shared/utils/damageCalc';
import { DEFAULT_BOOSTS } from '@nuzlify/shared/utils/damageCalc';

interface StatStagesModalProps {
  open: boolean;
  onClose: () => void;
  attackerBoosts: BoostsState;
  defenderBoosts: BoostsState;
  onApply: (attackerBoosts: BoostsState, defenderBoosts: BoostsState) => void;
}

const STAT_KEYS: { key: keyof BoostsState; label: string }[] = [
  { key: 'atk', label: 'Attack' },
  { key: 'def', label: 'Defense' },
  { key: 'spa', label: 'Sp. Atk' },
  { key: 'spd', label: 'Sp. Def' },
  { key: 'spe', label: 'Speed' },
];


function getStageColor(value: number, isLight: boolean): string {
  if (value === 0) return isLight ? '#64748B' : '#94A3B8';
  if (value > 0) return isLight ? '#16A34A' : '#4ADE80';
  return isLight ? '#DC2626' : '#F87171';
}

function formatStage(value: number): string {
  if (value === 0) return '0';
  return value > 0 ? `+${value}` : `${value}`;
}

export function getActiveBoostTags(
  attackerBoosts: BoostsState,
  defenderBoosts: BoostsState,
): { label: string; side: 'attacker' | 'defender' }[] {
  const tags: { label: string; side: 'attacker' | 'defender' }[] = [];
  for (const k of STAT_KEYS) {
    if (attackerBoosts[k.key] !== 0) {
      tags.push({ label: `${formatStage(attackerBoosts[k.key])} ${k.label}`, side: 'attacker' });
    }
  }
  for (const k of STAT_KEYS) {
    if (defenderBoosts[k.key] !== 0) {
      tags.push({ label: `${formatStage(defenderBoosts[k.key])} ${k.label}`, side: 'defender' });
    }
  }
  return tags;
}

function BoostPanel({
  label,
  boosts,
  onChange,
  isLight,
  textPrimary,
  textSecondary,
  panelBorder,
}: {
  label: string;
  boosts: BoostsState;
  onChange: (b: BoostsState) => void;
  isLight: boolean;
  textPrimary: string;
  textSecondary: string;
  panelBorder: string;
}) {
  return (
    <div style={{ flex: 1, minWidth: 180 }}>
      <div style={{
        fontSize: '0.75rem',
        fontWeight: 700,
        color: textSecondary,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        marginBottom: 8,
      }}>
        {label}
      </div>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: 10,
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${panelBorder}`,
        backgroundColor: isLight ? 'rgba(248,250,252,0.6)' : 'rgba(15,23,42,0.4)',
      }}>
        {STAT_KEYS.map(({ key, label: statLabel }) => {
          const value = boosts[key];
          return (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                fontSize: '0.78rem',
                color: textPrimary,
                fontWeight: 600,
                width: 56,
                flexShrink: 0,
              }}>
                {statLabel}
              </span>
              <button
                type="button"
                onClick={() => onChange({ ...boosts, [key]: Math.max(-6, value - 1) })}
                disabled={value <= -6}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 4,
                  border: `1px solid ${panelBorder}`,
                  backgroundColor: isLight ? '#fff' : '#1E293B',
                  color: value <= -6 ? (isLight ? '#CBD5E1' : '#475569') : textPrimary,
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: value <= -6 ? 'default' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                }}
              >
                -
              </button>
              <span style={{
                width: 28,
                textAlign: 'center',
                fontSize: '0.82rem',
                fontWeight: 700,
                color: getStageColor(value, isLight),
              }}>
                {formatStage(value)}
              </span>
              <button
                type="button"
                onClick={() => onChange({ ...boosts, [key]: Math.min(6, value + 1) })}
                disabled={value >= 6}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 4,
                  border: `1px solid ${panelBorder}`,
                  backgroundColor: isLight ? '#fff' : '#1E293B',
                  color: value >= 6 ? (isLight ? '#CBD5E1' : '#475569') : textPrimary,
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: value >= 6 ? 'default' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                }}
              >
                +
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StatStagesModal({ open, onClose, attackerBoosts, defenderBoosts, onApply }: StatStagesModalProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [draftAttacker, setDraftAttacker] = useState(attackerBoosts);
  const [draftDefender, setDraftDefender] = useState(defenderBoosts);

  const [lastAttacker, setLastAttacker] = useState(attackerBoosts);
  const [lastDefender, setLastDefender] = useState(defenderBoosts);
  if (attackerBoosts !== lastAttacker || defenderBoosts !== lastDefender) {
    setDraftAttacker(attackerBoosts);
    setDraftDefender(defenderBoosts);
    setLastAttacker(attackerBoosts);
    setLastDefender(defenderBoosts);
  }

  if (!open) return null;

  const textPrimary = isLight ? '#0F172A' : '#F8FAFC';
  const textSecondary = isLight ? '#64748B' : '#94A3B8';
  const panelBorder = isLight ? '#E2E8F0' : '#374151';
  const modalBg = isLight ? '#FFFFFF' : '#0F172A';

  const handleApply = () => {
    onApply(draftAttacker, draftDefender);
    onClose();
  };

  const handleReset = () => {
    setDraftAttacker({ ...DEFAULT_BOOSTS });
    setDraftDefender({ ...DEFAULT_BOOSTS });
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
      }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '95%',
          maxWidth: 480,
          maxHeight: '85vh',
          overflowY: 'auto',
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${panelBorder}`,
          backgroundColor: modalBg,
          padding: 20,
          boxSizing: 'border-box',
        }}
      >
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: textPrimary }}>
            Stat Stages
          </span>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: textSecondary,
              fontSize: '1.2rem',
              cursor: 'pointer',
              padding: '0 4px',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ fontSize: '0.75rem', color: textSecondary, marginBottom: 14 }}>
          Set stat stage modifiers (-6 to +6). E.g. +1 Atk after Swords Dance, -1 Atk from Intimidate.
        </div>

        <div style={{
          display: 'flex',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 16,
        }}>
          <BoostPanel
            label="Your Pokemon"
            boosts={draftAttacker}
            onChange={setDraftAttacker}
            isLight={isLight}
            textPrimary={textPrimary}
            textSecondary={textSecondary}
            panelBorder={panelBorder}
          />
          <BoostPanel
            label="Opponent's Pokemon"
            boosts={draftDefender}
            onChange={setDraftDefender}
            isLight={isLight}
            textPrimary={textPrimary}
            textSecondary={textSecondary}
            panelBorder={panelBorder}
          />
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={handleReset}
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${panelBorder}`,
              backgroundColor: 'transparent',
              color: textSecondary,
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reset
          </button>
          <button
            onClick={handleApply}
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              backgroundColor: '#3B82F6',
              color: '#FFFFFF',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
