import { useMemo, useState, type CSSProperties } from 'react';
import type {
  MergePreview,
  ParsedPokemonPreview,
  ParsedSavePreview,
  SaveImportChoices,
} from '@nuzlify/shared/types';
import { getSaveBadgeMax, suggestDeathBoxes } from '@nuzlify/shared/types';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { formatGameName } from '@nuzlify/shared/utils/formatGameName';
import { formatRouteName } from '@nuzlify/shared/utils/formatRouteName';
import { SaveRouteTimeline } from './SaveRouteTimeline';

interface SavePreviewModalProps {
  preview: ParsedSavePreview;
  mode: 'create' | 'update';
  /** Update mode: what the merge would do (from plan-update-from-save). */
  mergePreview?: MergePreview | null;
  onConfirm: (choices: SaveImportChoices, gameName?: string) => void;
  onCancel: () => void;
  isLoading?: boolean;
  /** Why the last confirm failed. Shown by the confirm button, not on the page behind. */
  error?: string | null;
}

const NO_LOCATION_COPY =
  "This game doesn't record where Pokémon were caught. Assign routes on the Routes tab.";
const WORKED_OUT_COPY =
  "This game doesn't record where Pokémon were caught, so your route is worked out from badges and trainers.";

/** Gen 1 and Gold/Silver saves have no catch location (Crystal does). */
const recordsNoLocation = (preview: ParsedSavePreview) =>
  preview.generation === 1 || preview.game === 'Gold/Silver';

const displayName = (p: { nickname?: string | null; name: string }) =>
  p.nickname ? `${p.nickname} (${p.name})` : p.name;

const sectionTitle: CSSProperties = {
  color: 'var(--color-text-primary)',
  fontSize: '14px',
  fontWeight: 600,
  margin: '0 0 8px 0',
};

const listBox: CSSProperties = {
  maxHeight: '220px',
  overflowY: 'auto',
  marginBottom: '20px',
  padding: '8px',
  backgroundColor: 'var(--color-bg-light)',
  borderRadius: '8px',
  border: '1px solid var(--color-border)',
};

const Sprite = ({ name }: { name: string }) => {
  const src = getPokemonSpritePath(name);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      style={{ width: '32px', height: '32px', imageRendering: 'pixelated', flexShrink: 0 }}
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
    />
  );
};

/**
 * Pokémon the user picks a route for: a location covering several app routes
 * (one_to_many), or a save with no catch location (candidates). "" = not picked.
 */
function initialAreaPicks(pokemon: ParsedPokemonPreview[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of pokemon) {
    const s = p.route_suggestion;
    if (!p.save_key || !s || s.slugs.length === 0) continue;
    if (s.kind === 'one_to_many') out[p.save_key] = s.chosen ?? s.slugs[0];
    else if (s.kind === 'candidates') out[p.save_key] = s.chosen ?? '';
  }
  return out;
}

const FaintedTag = () => (
  <span data-testid="fainted-tag" style={{
    color: '#fff', backgroundColor: '#991B1B', borderRadius: '4px', padding: '1px 6px',
    fontSize: '11px', fontWeight: 600, textTransform: 'none',
  }}>
    Fainted
  </span>
);

const note: CSSProperties = { fontSize: '13px', color: 'var(--color-text-secondary)', margin: '0 0 8px 0' };
const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', flexWrap: 'wrap' };
const monLabel: CSSProperties = { fontSize: '12px', textTransform: 'capitalize', minWidth: '120px' };

export const SavePreviewModal = ({
  preview,
  mode,
  mergePreview,
  onConfirm,
  onCancel,
  isLoading,
  error,
}: SavePreviewModalProps) => {
  const [selectedVersion, setSelectedVersion] = useState<string>(
    preview.compatible_versions.length === 1 ? preview.compatible_versions[0] : ''
  );
  const [areaPicks, setAreaPicks] = useState(() => initialAreaPicks(preview.pokemon));
  const [deathBoxes, setDeathBoxes] = useState<Set<number>>(
    () => new Set(mergePreview ? mergePreview.death_boxes : suggestDeathBoxes(preview.box_names))
  );
  const [fainted, setFainted] = useState<Set<string>>(() => new Set());
  const [rejected, setRejected] = useState<Set<number>>(() => new Set());
  // Every route the player passed without a catch starts as Seen (one click to undo).
  const [seen, setSeen] = useState<Set<string>>(
    () => new Set((preview.route_timeline ?? []).filter(e => e.status === 'attention').map(e => e.slug))
  );
  const inferred = preview.inferred_routes ?? [];

  const needsVersionPicker = mode === 'create' && preview.compatible_versions.length > 1;
  const blockedReason = mergePreview?.blocked_reason ?? null;

  const previewParty = preview.pokemon.filter(p => p.status === 'Party');
  const previewStored = preview.pokemon.filter(p => p.status === 'Stored');
  const summary = preview.route_summary;
  const noLocation = recordsNoLocation(preview);
  const timeline = preview.route_timeline ?? [];
  const onTimeline = new Set(timeline.flatMap(e => e.keys));
  // Catches with a route that the timeline doesn't show (a place outside the route order).
  const otherCatches = preview.pokemon.filter(p => {
    const s = p.route_suggestion;
    return Boolean(p.save_key && s && s.chosen && s.kind !== 'non_route' && !onTimeline.has(p.save_key));
  });
  const picked = new Set(Object.values(areaPicks).filter(Boolean));
  const candidateMons = preview.pokemon.filter(p => p.save_key && p.route_suggestion?.kind === 'candidates');
  const candidatePlaced = candidateMons.filter(p => areaPicks[p.save_key as string]).length;
  const seenCandidates = timeline
    .filter(e => e.status === 'attention' && !picked.has(e.slug))
    .map(e => e.slug);

  const boxes = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of preview.pokemon) {
      if (p.save_storage === 'box' && p.save_box != null) {
        counts.set(p.save_box, (counts.get(p.save_box) ?? 0) + 1);
      }
    }
    const names = preview.box_names ?? {};
    const indexes = new Set([...Object.keys(names).map(Number), ...counts.keys()]);
    return [...indexes].sort((a, b) => a - b).map(i => ({
      index: i,
      name: names[String(i)] || `Box ${i + 1}`,
      count: counts.get(i) ?? 0,
    })).filter(b => b.count > 0);
  }, [preview]);

  const inDeathBox = (p: ParsedPokemonPreview) =>
    p.save_storage === 'box' && p.save_box != null && deathBoxes.has(p.save_box);
  const isFainted = (p: ParsedPokemonPreview) => inDeathBox(p) || (!!p.save_key && fainted.has(p.save_key));
  const deathBoxCount = preview.pokemon.filter(inDeathBox).length;

  // A location with no route yet: show its name from the save when known.
  const placeName = (id: number) =>
    preview.pokemon.find(p => p.met_location_id === id && p.met_location_name)?.met_location_name ?? `Location #${id}`;
  const unmappedLabels = (summary?.unmapped_ids ?? []).map(id => `${placeName(id)} (#${id}, not mapped yet)`);
  const untrackedLabels = (summary?.untracked_ids ?? []).map(placeName);

  const toggle = <T,>(set: Set<T>, value: T): Set<T> => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  };

  // Gen 1 and Gold/Silver saves that reach no route at all (no badges, no
  // trainers): the route section is replaced by a note.
  const routeSectionHidden = noLocation && timeline.length === 0;

  const handleConfirm = () => {
    // Picks and Seen marks the user never saw (pre-filled while the section
    // was hidden) must not reach their route progress.
    const choices: SaveImportChoices = {
      confirmed_routes: routeSectionHidden
        ? {}
        : Object.fromEntries(Object.entries(areaPicks).filter(([, slug]) => slug)),
      death_boxes: [...deathBoxes].sort((a, b) => a - b),
      fainted_keys: [...fainted],
      seen_routes: routeSectionHidden ? [] : seenCandidates.filter(slug => seen.has(slug)),
    };
    if (mode === 'update') choices.rejected_matches = [...rejected];
    onConfirm(choices, mode === 'create' ? selectedVersion : undefined);
  };


  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '16px',
    }}>
      <div
        role="dialog"
        aria-label={mode === 'create' ? 'Import Save File' : 'Update from Save File'}
        style={{
          maxWidth: '760px',
          width: '100%',
          maxHeight: '85vh',
          // The window keeps its rounded border; only the body scrolls.
          display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 0,
        }}
        className="card save-preview"
      >
        <div className="save-preview-body thin-scroll">
        <h2 style={{ color: 'var(--color-text-primary)', fontSize: '1.5rem', marginBottom: '16px' }}>
          {mode === 'create' ? 'Import Save File' : 'Update from Save File'}
        </h2>

        {blockedReason && (
          <div role="alert" style={{
            marginBottom: '16px',
            padding: '12px',
            borderRadius: '8px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: '14px',
          }}>
            {blockedReason}
          </div>
        )}

        <div style={{
          marginBottom: '16px',
          padding: '12px',
          backgroundColor: 'var(--color-bg-light)',
          borderRadius: '8px',
          fontSize: '14px',
          color: 'var(--color-text-primary)',
        }}>
          <p style={{ margin: '0 0 4px 0' }}><strong>Game:</strong> {preview.game} (Gen {preview.generation})</p>
          <p style={{ margin: '0 0 4px 0' }}><strong>Trainer:</strong> {preview.trainer_name}</p>
          <p style={{ margin: '0 0 4px 0' }}>
            <strong>Pokemon:</strong> {preview.pokemon.length} total ({previewParty.length} party, {previewStored.length} stored)
          </p>
          <p style={{ margin: 0 }}>
            <strong>Badges:</strong> {preview.badges.length > 0
              ? `${preview.badges.length}/${getSaveBadgeMax(preview.generation, preview.game)} — ${preview.badges.join(', ')}`
              : 'None detected'}
          </p>
        </div>

        {needsVersionPicker && (
          <div
            role="group"
            aria-label="Which version are you playing? (required)"
            style={{
              marginBottom: '20px', padding: '12px', borderRadius: '8px',
              border: `2px solid ${selectedVersion ? 'var(--color-border)' : '#EF4444'}`,
            }}
          >
            <p style={{ ...sectionTitle, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              Which version are you playing?
              {!selectedVersion && (
                <span style={{
                  fontSize: '11px', fontWeight: 700, color: '#fff', backgroundColor: '#EF4444',
                  borderRadius: '999px', padding: '1px 8px',
                }}>Required</span>
              )}
            </p>
            <p style={note}>Pick the version you're playing.</p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              {preview.compatible_versions.map(version => (
                <button
                  key={version}
                  onClick={() => setSelectedVersion(version)}
                  aria-pressed={selectedVersion === version}
                  className={selectedVersion === version ? 'btn btn-primary' : 'btn btn-outline'}
                  style={{ flex: 1, padding: '10px 16px' }}
                >
                  {formatGameName(version)}
                </button>
              ))}
            </div>
          </div>
        )}

        {routeSectionHidden ? (
          <section style={{ marginBottom: '20px' }}>
            <p style={sectionTitle}>Your route so far</p>
            <p style={note}>{NO_LOCATION_COPY}</p>
          </section>
        ) : (
          <>
          {noLocation && <p style={note}>{WORKED_OUT_COPY}</p>}
          {candidateMons.length > 0 && (
            <section data-testid="where-caught" style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                <p style={sectionTitle}>Where were these caught?</p>
                <span data-testid="where-caught-progress" style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                  {candidatePlaced} of {candidateMons.length} placed
                </span>
              </div>
              <div style={{
                border: '1px solid var(--color-border)', borderRadius: '8px', backgroundColor: 'var(--color-bg-light)',
                maxHeight: '360px', overflowY: 'auto',
              }} className="thin-scroll">
                {candidateMons.map((p, i) => {
                  const key = p.save_key as string;
                  const s = p.route_suggestion!;
                  const pick = areaPicks[key] ?? '';
                  const hint = s.slugs.length === 0
                    ? 'Not found on any route.'
                    : s.chosen && pick === s.chosen
                      ? 'Filled in: the only route that fits'
                      : s.slugs.length === 1 ? '1 possible route' : `${s.slugs.length} possible routes`;
                  return (
                    <div key={key} style={{
                      display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
                      padding: '8px 12px',
                      borderTop: i === 0 ? 'none' : '1px solid var(--color-border)',
                    }}>
                      <Sprite name={p.name} />
                      <div style={{ flex: '1 1 160px', minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)', textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          {displayName(p)}
                          <span style={{ fontWeight: 400, color: 'var(--color-text-secondary)' }}>Lv. {p.level}</span>
                          {isFainted(p) && <FaintedTag />}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{hint}</div>
                      </div>
                      {s.slugs.length > 0 && (
                        <select
                          className="input"
                          value={pick}
                          onChange={e => setAreaPicks(prev => ({ ...prev, [key]: e.target.value }))}
                          aria-label={`Route for ${displayName(p)}`}
                          style={{
                            flex: '0 1 220px', width: '220px', fontSize: '13px',
                            padding: '7px 30px 7px 10px',
                            borderWidth: '1.5px',
                            borderStyle: pick ? 'solid' : 'dashed',
                            color: pick ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                          }}
                        >
                          <option value="">Not sure yet</option>
                          {s.slugs.map(slug => <option key={slug} value={slug}>{formatRouteName(slug)}</option>)}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <SaveRouteTimeline
            timeline={timeline}
            pokemon={preview.pokemon}
            inferred={inferred}
            areaPicks={areaPicks}
            onPick={(key, slug) => setAreaPicks(prev => ({ ...prev, [key]: slug }))}
            seen={seen}
            onToggleSeen={slug => setSeen(prev => toggle(prev, slug))}
            isFainted={isFainted}
          />
          </>
        )}

        {!noLocation && (
          <section style={{ marginBottom: '20px' }}>
            {summary && (summary.non_route > 0 || summary.unknown > 0) && (
              <p style={note}>
                {[
                  summary.non_route > 0 && `${summary.non_route} not from a route (eggs, trades, event gifts)`,
                  summary.unknown > 0 && `${summary.unknown} with no location`,
                ].filter(Boolean).join(', ')}.
              </p>
            )}
            {otherCatches.length > 0 && (
              <>
                <p style={sectionTitle}>Other catches</p>
                <div style={listBox} className="thin-scroll">
                  {otherCatches.map(p => (
                    <div key={p.save_key} data-testid="other-catch" style={row}>
                      <Sprite name={p.name} />
                      <span style={monLabel}>{displayName(p)} Lv.{p.level}</span>
                      <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                        {formatRouteName(p.route_suggestion!.chosen ?? '')}
                      </span>
                      {isFainted(p) && <FaintedTag />}
                    </div>
                  ))}
                </div>
              </>
            )}
            {untrackedLabels.length > 0 && (
              <>
                <p style={sectionTitle}>After the main story (not tracked)</p>
                <p data-testid="untracked" style={note}>{untrackedLabels.join(', ')}</p>
              </>
            )}
            {unmappedLabels.length > 0 && (
              <ul style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: '0 0 8px 0', paddingLeft: '18px' }}>
                {unmappedLabels.map(label => <li key={label}>{label}</li>)}
              </ul>
            )}
          </section>
        )}

        {mode === 'update' && mergePreview && (
          <>
            <p style={sectionTitle}>Not found in this save ({mergePreview.possibly_gone.length})</p>
            <p style={note}>Kept. Check if they died, were released or traded.</p>
            <div data-testid="possibly-gone" style={listBox} className="thin-scroll">
              {mergePreview.possibly_gone.length === 0 ? (
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--color-text-secondary)' }}>None</p>
              ) : mergePreview.possibly_gone.map(p => (
                <div key={p.id} style={row}>
                  <Sprite name={p.name} />
                  <span style={{ fontSize: '12px', textTransform: 'capitalize' }}>{displayName(p)} Lv.{p.level}</span>
                </div>
              ))}
            </div>

            {mergePreview.moved_out_of_death_box.length > 0 && (
              <>
                <p style={sectionTitle}>Moved out of a death box</p>
                <p style={note}>Their status hasn't changed. Update them on the Team page if they're alive.</p>
                <div style={listBox} className="thin-scroll">
                  {mergePreview.moved_out_of_death_box.map(p => (
                    <div key={p.id} style={{ fontSize: '12px', textTransform: 'capitalize', padding: '4px 0' }}>
                      {displayName(p)} Lv.{p.level}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {mode === 'update' && mergePreview && mergePreview.uncertain_matches.length > 0 && (
          <>
            <p style={sectionTitle}>Check these matches</p>
            <p style={note}>These couldn't be matched for certain. Untick any that are a different Pokémon.</p>
            <div style={listBox} className="thin-scroll">
              {mergePreview.uncertain_matches.map(m => (
                <label key={m.row.id} data-testid={`uncertain-match-${m.row.id}`} style={{ ...row, fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={!rejected.has(m.row.id)}
                    onChange={() => setRejected(prev => toggle(prev, m.row.id))}
                  />
                  <Sprite name={m.row.name} />
                  <span style={{ textTransform: 'capitalize' }}>{displayName(m.row)} Lv.{m.row.level}</span>
                  <span aria-hidden="true">→</span>
                  <Sprite name={m.incoming_name} />
                  <span style={{ textTransform: 'capitalize' }}>
                    {displayName({ name: m.incoming_name, nickname: m.incoming_nickname })} Lv.{m.incoming_level}
                  </span>
                </label>
              ))}
            </div>
          </>
        )}

        {boxes.length > 0 && (
          <div style={{ marginBottom: '20px' }}>
            <p style={sectionTitle}>Death boxes</p>
            <p style={note}>Mark Pokémon in these boxes as Fainted.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
              {boxes.map(b => (
                <label key={b.index} style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    checked={deathBoxes.has(b.index)}
                    onChange={() => setDeathBoxes(prev => toggle(prev, b.index))}
                  />
                  {b.name} ({b.count})
                </label>
              ))}
            </div>
            {deathBoxCount > 0 && (
              <p data-testid="death-box-note" style={{ fontSize: '13px', margin: '8px 0 0 0', color: 'var(--color-fainted-text)' }}>
                {deathBoxCount} Pokémon will be marked Fainted.
              </p>
            )}
          </div>
        )}

        <p style={sectionTitle}>Pokémon in this save</p>
        <div style={listBox} className="thin-scroll">
          {preview.pokemon.length === 0 ? (
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--color-text-secondary)' }}>No pokemon in save</p>
          ) : (
            preview.pokemon.map((p, i) => {
              const key = p.save_key;
              const boxDead = inDeathBox(p);
              const dead = isFainted(p);
              return (
                <div
                  key={key ?? i}
                  data-testid={key ? `save-mon-${key}` : undefined}
                  data-fainted={dead}
                  style={{ ...row, flexWrap: 'nowrap' }}
                >
                  {/* A fainted Pokémon is shown greyed out; the toggle is the only label. */}
                  <span style={{ display: 'inline-flex', filter: dead ? 'grayscale(1)' : undefined, opacity: dead ? 0.45 : 1 }}>
                    <Sprite name={p.name} />
                  </span>
                  <span style={{
                    ...monLabel, flex: 1, minWidth: 0,
                    color: dead ? 'var(--color-text-secondary)' : undefined,
                  }}>
                    {p.origin_kind === 'unhatched_egg' ? `Egg (${displayName(p)})` : `${displayName(p)} Lv.${p.level}`} ({p.status})
                  </span>
                  {boxDead ? (
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-fainted-text)', whiteSpace: 'nowrap' }}>
                      In death box
                    </span>
                  ) : key && (
                    <button
                      type="button"
                      onClick={() => setFainted(prev => toggle(prev, key))}
                      aria-pressed={dead}
                      aria-label={`Fainted: ${displayName(p)}`}
                      className="btn"
                      style={{
                        padding: '4px 10px', fontSize: '12px', minWidth: '96px', flexShrink: 0, whiteSpace: 'nowrap',
                        border: '1px solid', boxShadow: 'none',
                        // Alive rows stay quiet so only the fainted ones stand out.
                        ...(dead
                          ? { backgroundColor: '#991B1B', borderColor: '#991B1B', color: '#fff', fontWeight: 600 }
                          : { backgroundColor: 'transparent', borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)', fontWeight: 400 }),
                      }}
                    >
                      {dead ? 'Fainted' : 'Mark fainted'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        </div>

        {/* Footer outside the scrolling body: everything above is optional,
            so the import is always one click away. */}
        <div
          data-testid="import-actions"
          style={{
            flexShrink: 0, padding: '14px var(--sp-pad)',
            backgroundColor: 'var(--color-bg-card, var(--color-bg-light))',
            borderTop: '1px solid var(--color-border)',
            boxShadow: '0 -8px 16px -12px rgba(0, 0, 0, 0.35)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap',
          }}
        >
          {error && (
            <p role="alert" style={{
              margin: 0, flex: '1 1 100%', fontSize: '13px', fontWeight: 600, color: '#EF4444',
              padding: '8px 10px', borderRadius: '6px', border: '1px solid #EF4444',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
            }}>
              {error}
            </p>
          )}
          <p style={{
            margin: 0, fontSize: '13px', flex: '1 1 220px', minWidth: 0,
            color: needsVersionPicker && !selectedVersion ? '#EF4444' : 'var(--color-text-secondary)',
            fontWeight: needsVersionPicker && !selectedVersion ? 600 : 400,
          }}>
            {needsVersionPicker && !selectedVersion
              ? 'Pick your version above to import.'
              : blockedReason
                ? "This save can't be imported here."
                : 'Everything above is optional.'}
          </p>
          <div style={{ display: 'flex', gap: '12px', marginLeft: 'auto' }}>
            <button onClick={onCancel} className="btn btn-outline" disabled={isLoading} style={{ padding: '10px 20px' }}>
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              className="btn btn-primary"
              disabled={isLoading || !!blockedReason || (needsVersionPicker && !selectedVersion)}
              style={{ padding: '10px 20px', whiteSpace: 'nowrap' }}
            >
              {mode === 'update'
                ? (isLoading ? 'Updating...' : 'Confirm Update')
                : (isLoading ? 'Importing...' : 'Confirm Import')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
