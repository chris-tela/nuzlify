import { useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import type { FieldState, SideState } from '@nuzlify/shared/utils/damageCalc';
import { DEFAULT_SIDE, DEFAULT_FIELD } from '@nuzlify/shared/utils/damageCalc';
import type { GenerationNum } from '@smogon/calc';

interface FieldSettingsModalProps {
  open: boolean;
  onClose: () => void;
  field: FieldState;
  onApply: (field: FieldState) => void;
  gen: GenerationNum;
}

// Option definitions

const WEATHER_OPTIONS: { value: FieldState['weather']; label: string; minGen: number }[] = [
  { value: '', label: 'None', minGen: 1 },
  { value: 'Sun', label: 'Sun', minGen: 2 },
  { value: 'Rain', label: 'Rain', minGen: 2 },
  { value: 'Sand', label: 'Sandstorm', minGen: 2 },
  { value: 'Hail', label: 'Hail', minGen: 3 },
  { value: 'Snow', label: 'Snow', minGen: 9 },
  { value: 'Harsh Sunshine', label: 'Harsh Sun', minGen: 6 },
  { value: 'Heavy Rain', label: 'Heavy Rain', minGen: 6 },
  { value: 'Strong Winds', label: 'Strong Winds', minGen: 6 },
];

const TERRAIN_OPTIONS: { value: FieldState['terrain']; label: string; minGen: number }[] = [
  { value: '', label: 'None', minGen: 1 },
  { value: 'Electric', label: 'Electric', minGen: 6 },
  { value: 'Grassy', label: 'Grassy', minGen: 6 },
  { value: 'Psychic', label: 'Psychic', minGen: 7 },
  { value: 'Misty', label: 'Misty', minGen: 6 },
];

interface FieldToggle {
  key: keyof FieldState;
  label: string;
  minGen: number;
}

const FIELD_TOGGLES: FieldToggle[] = [
  { key: 'isGravity', label: 'Gravity', minGen: 4 },
  { key: 'isMagicRoom', label: 'Magic Room', minGen: 5 },
  { key: 'isWonderRoom', label: 'Wonder Room', minGen: 5 },
];

interface FieldAbilityToggle {
  key: keyof FieldState;
  label: string;
  minGen: number;
}

const FIELD_AURA_OPTIONS: FieldAbilityToggle[] = [
  { key: 'isFairyAura', label: 'Fairy Aura', minGen: 6 },
  { key: 'isDarkAura', label: 'Dark Aura', minGen: 6 },
  { key: 'isAuraBreak', label: 'Aura Break', minGen: 6 },
  { key: 'isBeadsOfRuin', label: 'Beads of Ruin', minGen: 9 },
  { key: 'isSwordOfRuin', label: 'Sword of Ruin', minGen: 9 },
  { key: 'isTabletsOfRuin', label: 'Tablets of Ruin', minGen: 9 },
  { key: 'isVesselOfRuin', label: 'Vessel of Ruin', minGen: 9 },
];

interface SideOption {
  key: keyof SideState;
  label: string;
  minGen: number;
  type: 'boolean' | 'spikes' | 'switching';
}

const SIDE_OPTIONS: SideOption[] = [
  // Screens
  { key: 'isReflect', label: 'Reflect', minGen: 1, type: 'boolean' },
  { key: 'isLightScreen', label: 'Light Screen', minGen: 1, type: 'boolean' },
  { key: 'isAuroraVeil', label: 'Aurora Veil', minGen: 7, type: 'boolean' },
  // Hazards
  { key: 'isSR', label: 'Stealth Rock', minGen: 4, type: 'boolean' },
  { key: 'spikes', label: 'Spikes', minGen: 2, type: 'spikes' },
  { key: 'steelsurge', label: 'Steel Surge', minGen: 8, type: 'boolean' },
  // Residual damage
  { key: 'isSeeded', label: 'Leech Seed', minGen: 1, type: 'boolean' },
  { key: 'isSaltCured', label: 'Salt Cure', minGen: 9, type: 'boolean' },
  { key: 'vinelash', label: 'G-Max Vine Lash', minGen: 8, type: 'boolean' },
  { key: 'wildfire', label: 'G-Max Wildfire', minGen: 8, type: 'boolean' },
  { key: 'cannonade', label: 'G-Max Cannonade', minGen: 8, type: 'boolean' },
  { key: 'volcalith', label: 'G-Max Volcalith', minGen: 8, type: 'boolean' },
  // Boosts & support
  { key: 'isHelpingHand', label: 'Helping Hand', minGen: 3, type: 'boolean' },
  { key: 'isTailwind', label: 'Tailwind', minGen: 4, type: 'boolean' },
  { key: 'isFlowerGift', label: 'Flower Gift', minGen: 4, type: 'boolean' },
  { key: 'isFriendGuard', label: 'Friend Guard', minGen: 5, type: 'boolean' },
  { key: 'isBattery', label: 'Battery', minGen: 7, type: 'boolean' },
  { key: 'isPowerSpot', label: 'Power Spot', minGen: 8, type: 'boolean' },
  { key: 'isSteelySpirit', label: 'Steely Spirit', minGen: 8, type: 'boolean' },
  // Status
  { key: 'isProtected', label: 'Protected', minGen: 2, type: 'boolean' },
  { key: 'isForesight', label: 'Foresight', minGen: 2, type: 'boolean' },
  { key: 'isSwitching', label: 'Switching', minGen: 1, type: 'switching' },
];

// Active effect tags

type FieldTag = { label: string; side: 'global' | 'attacker' | 'defender' };

function getSideTags(side: SideState, owner: 'attacker' | 'defender'): FieldTag[] {
  const tags: FieldTag[] = [];
  for (const opt of SIDE_OPTIONS) {
    if (opt.type === 'spikes') {
      if (side.spikes > 0) tags.push({ label: side.spikes > 1 ? `Spikes x${side.spikes}` : 'Spikes', side: owner });
    } else if (opt.type === 'switching') {
      if (side.isSwitching) tags.push({ label: `Switching ${side.isSwitching}`, side: owner });
    } else if (side[opt.key]) {
      tags.push({ label: opt.label, side: owner });
    }
  }
  return tags;
}

export function getActiveFieldTags(field: FieldState): FieldTag[] {
  const tags: FieldTag[] = [];
  if (field.weather) {
    const w = WEATHER_OPTIONS.find(o => o.value === field.weather);
    tags.push({ label: w?.label ?? field.weather, side: 'global' });
  }
  if (field.terrain) {
    const t = TERRAIN_OPTIONS.find(o => o.value === field.terrain);
    tags.push({ label: (t?.label ?? field.terrain) + ' Terrain', side: 'global' });
  }
  for (const t of FIELD_TOGGLES) {
    if (field[t.key]) tags.push({ label: t.label, side: 'global' });
  }
  for (const a of FIELD_AURA_OPTIONS) {
    if (field[a.key]) tags.push({ label: a.label, side: 'global' });
  }
  tags.push(...getSideTags(field.attackerSide, 'attacker'));
  tags.push(...getSideTags(field.defenderSide, 'defender'));
  return tags;
}

// Subcomponents

function ChipRow<T extends string>({
  options,
  value,
  onChange,
  gen,
  isLight,
  textPrimary,
  panelBorder,
}: {
  options: { value: T; label: string; minGen: number }[];
  value: T;
  onChange: (v: T) => void;
  gen: GenerationNum;
  isLight: boolean;
  textPrimary: string;
  panelBorder: string;
}) {
  const filtered = options.filter(o => gen >= o.minGen);
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {filtered.map(o => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          style={{
            padding: '5px 12px',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${value === o.value ? '#3B82F6' : panelBorder}`,
            backgroundColor: value === o.value
              ? (isLight ? '#DBEAFE' : '#1E3A5F')
              : 'transparent',
            color: value === o.value
              ? (isLight ? '#1D4ED8' : '#93C5FD')
              : textPrimary,
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SectionLabel({ children, textSecondary }: { children: string; textSecondary: string }) {
  return (
    <div style={{
      fontSize: '0.75rem',
      fontWeight: 700,
      color: textSecondary,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: 6,
    }}>
      {children}
    </div>
  );
}

function SidePanel({
  label,
  side,
  onChange,
  gen,
  isLight,
  textPrimary,
  textSecondary,
  panelBorder,
}: {
  label: string;
  side: SideState;
  onChange: (side: SideState) => void;
  gen: GenerationNum;
  isLight: boolean;
  textPrimary: string;
  textSecondary: string;
  panelBorder: string;
}) {
  const options = SIDE_OPTIONS.filter(o => gen >= o.minGen);

  return (
    <div style={{ flex: 1, minWidth: 180 }}>
      <SectionLabel textSecondary={textSecondary}>{label}</SectionLabel>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: 10,
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${panelBorder}`,
        backgroundColor: isLight ? 'rgba(248,250,252,0.6)' : 'rgba(15,23,42,0.4)',
      }}>
        {options.map(opt => {
          if (opt.type === 'spikes') {
            return (
              <div key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.8rem', color: textPrimary, flex: 1 }}>{opt.label}</span>
                <select
                  value={side.spikes}
                  onChange={e => onChange({ ...side, spikes: Number(e.target.value) })}
                  style={{
                    width: 48,
                    padding: '2px 4px',
                    fontSize: '0.78rem',
                    borderRadius: 4,
                    border: `1px solid ${panelBorder}`,
                    backgroundColor: isLight ? '#fff' : '#1E293B',
                    color: textPrimary,
                  }}
                >
                  <option value={0}>0</option>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  {gen >= 3 && <option value={3}>3</option>}
                </select>
              </div>
            );
          }
          if (opt.type === 'switching') {
            return (
              <div key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.8rem', color: textPrimary, flex: 1 }}>{opt.label}</span>
                <select
                  value={side.isSwitching}
                  onChange={e => onChange({ ...side, isSwitching: e.target.value as '' | 'in' | 'out' })}
                  style={{
                    width: 64,
                    padding: '2px 4px',
                    fontSize: '0.78rem',
                    borderRadius: 4,
                    border: `1px solid ${panelBorder}`,
                    backgroundColor: isLight ? '#fff' : '#1E293B',
                    color: textPrimary,
                  }}
                >
                  <option value="">No</option>
                  <option value="in">In</option>
                  <option value="out">Out</option>
                </select>
              </div>
            );
          }
          return (
            <label key={opt.key} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
              fontSize: '0.8rem',
              color: textPrimary,
            }}>
              <input
                type="checkbox"
                checked={!!side[opt.key]}
                onChange={e => onChange({ ...side, [opt.key]: e.target.checked })}
                style={{ cursor: 'pointer' }}
              />
              {opt.label}
            </label>
          );
        })}
      </div>
    </div>
  );
}

// Main Modal

export function FieldSettingsModal({ open, onClose, field, onApply, gen }: FieldSettingsModalProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [draft, setDraft] = useState<FieldState>(field);

  // Sync draft when field prop changes (e.g. reset)
  const [lastField, setLastField] = useState(field);
  if (field !== lastField) {
    setDraft(field);
    setLastField(field);
  }

  if (!open) return null;

  const textPrimary = isLight ? '#0F172A' : '#F8FAFC';
  const textSecondary = isLight ? '#64748B' : '#94A3B8';
  const panelBorder = isLight ? '#E2E8F0' : '#374151';
  const modalBg = isLight ? '#FFFFFF' : '#0F172A';

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_FIELD, attackerSide: { ...DEFAULT_SIDE }, defenderSide: { ...DEFAULT_SIDE } });
  };

  const fieldToggles = FIELD_TOGGLES.filter(t => gen >= t.minGen);
  const auraOptions = FIELD_AURA_OPTIONS.filter(a => gen >= a.minGen);
  const hasTerrains = gen >= 6;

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
          maxWidth: 560,
          maxHeight: '85vh',
          overflowY: 'auto',
          borderRadius: 'var(--radius-md)',
          border: `1px solid ${panelBorder}`,
          backgroundColor: modalBg,
          padding: 20,
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: textPrimary }}>
            Field Effects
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

        {/* Weather */}
        <div style={{ marginBottom: 14 }}>
          <SectionLabel textSecondary={textSecondary}>Weather</SectionLabel>
          <ChipRow
            options={WEATHER_OPTIONS}
            value={draft.weather}
            onChange={weather => setDraft({ ...draft, weather })}
            gen={gen}
            isLight={isLight}
            textPrimary={textPrimary}
            panelBorder={panelBorder}
          />
        </div>

        {/* Terrain */}
        {hasTerrains && (
          <div style={{ marginBottom: 14 }}>
            <SectionLabel textSecondary={textSecondary}>Terrain</SectionLabel>
            <ChipRow
              options={TERRAIN_OPTIONS}
              value={draft.terrain}
              onChange={terrain => setDraft({ ...draft, terrain })}
              gen={gen}
              isLight={isLight}
              textPrimary={textPrimary}
              panelBorder={panelBorder}
            />
          </div>
        )}

        {/* Global field toggles (Gravity, Magic Room, Wonder Room) */}
        {fieldToggles.length > 0 && (
          <div style={{
            display: 'flex',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}>
            {fieldToggles.map(t => (
              <label key={t.key} style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: textPrimary,
              }}>
                <input
                  type="checkbox"
                  checked={!!draft[t.key]}
                  onChange={e => setDraft({ ...draft, [t.key]: e.target.checked })}
                  style={{ cursor: 'pointer' }}
                />
                {t.label}
              </label>
            ))}
          </div>
        )}

        {/* Aura / Ruin abilities */}
        {auraOptions.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <SectionLabel textSecondary={textSecondary}>Abilities (Field-Wide)</SectionLabel>
            <div style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
            }}>
              {auraOptions.map(a => (
                <label key={a.key} style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  color: textPrimary,
                }}>
                  <input
                    type="checkbox"
                    checked={!!draft[a.key]}
                    onChange={e => setDraft({ ...draft, [a.key]: e.target.checked })}
                    style={{ cursor: 'pointer' }}
                  />
                  {a.label}
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Side conditions */}
        <div style={{
          display: 'flex',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 16,
        }}>
          <SidePanel
            label="Your Side"
            side={draft.attackerSide}
            onChange={attackerSide => setDraft({ ...draft, attackerSide })}
            gen={gen}
            isLight={isLight}
            textPrimary={textPrimary}
            textSecondary={textSecondary}
            panelBorder={panelBorder}
          />
          <SidePanel
            label="Opponent's Side"
            side={draft.defenderSide}
            onChange={defenderSide => setDraft({ ...draft, defenderSide })}
            gen={gen}
            isLight={isLight}
            textPrimary={textPrimary}
            textSecondary={textSecondary}
            panelBorder={panelBorder}
          />
        </div>

        {/* Actions */}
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
