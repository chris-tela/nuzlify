import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { useUpdatePokemon, usePokemonInfo } from '../hooks/usePokemon';
import IVCalculatorTab from './IVCalculatorTab';
import EVCalculatorTab from './EVCalculatorTab';
import StatsTab from './StatsTab';
import { MoveSearchInput } from './MoveSearchInput';
import { ItemSearchInput } from './ItemSearchInput';
import { Nature, Status, type NatureValue, type StatusValue } from '../types/enums';
import type { Pokemon } from '../types/pokemon';
import { getGeneration } from '../utils/damageCalc';
import { getErrorDetail } from '../utils/errorHandler';

/**
 * Edit a Pokémon in place (General, IVs/DVs, EVs/Stat Exp, Stats), the same
 * editor as the Team page, for pages that show a Pokémon outside it.
 */
interface PokemonEditModalProps {
  pokemon: Pokemon;
  gameFileId: number;
  gameName: string;
  onClose: () => void;
}

type Tab = 'general' | 'ivs' | 'evs' | 'stats';

const label: CSSProperties = { display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 };

const Field = ({ id, title, children }: { id?: string; title: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} style={label}>{title}</label>
    {children}
  </div>
);

const titleCase = (s: string) => s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');

export const PokemonEditModal = ({ pokemon, gameFileId, gameName, onClose }: PokemonEditModalProps) => {
  const update = useUpdatePokemon(gameFileId);
  const { data: info } = usePokemonInfo(pokemon.poke_id ?? null);
  const generation = getGeneration(gameName);
  // The Pokémon's own system wins (as on the Team page), else the game's.
  const ivSystem: 'iv' | 'dv' = pokemon.ivs?.system ?? (generation <= 2 ? 'dv' : 'iv');
  const evSystem: 'ev' | 'stat_exp' =
    pokemon.evs?.system === 'stat_exp' || generation <= 2 ? 'stat_exp' : 'ev';

  const [tab, setTab] = useState<Tab>('general');
  const [nickname, setNickname] = useState(pokemon.nickname || '');
  const [levelInput, setLevelInput] = useState(String(pokemon.level));
  const [status, setStatus] = useState<StatusValue | ''>((pokemon.status as StatusValue) || Status.PARTY);
  const [nature, setNature] = useState<NatureValue | ''>((pokemon.nature as NatureValue) || '');
  const [ability, setAbility] = useState(pokemon.ability || '');
  const [gender, setGender] = useState(pokemon.gender || '');
  const [moves, setMoves] = useState<string[]>([...(pokemon.moves ?? []), '', '', '', ''].slice(0, 4));
  const [heldItem, setHeldItem] = useState(pokemon.held_item || '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const level = parseInt(levelInput, 10) || 0;
  const badLevel = (level < 1 || level > 100) && levelInput !== '';

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (level < 1 || level > 100) {
      setError('Level must be between 1 and 100');
      return;
    }
    const picked = moves.filter(m => m.trim());
    try {
      setError(null);
      await update.mutateAsync({
        pokemonId: pokemon.id,
        update: {
          nickname: nickname.trim() || null,
          level,
          status: status || null,
          nature: nature || null,
          ability: ability.trim() || null,
          gender: gender || null,
          moves: picked.length > 0 ? picked : null,
          held_item: heldItem.trim() || null,
        },
      });
      onClose();
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to update Pokemon');
    }
  };

  const name = pokemon.nickname || titleCase(pokemon.name);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="card"
        role="dialog"
        aria-label={`Edit ${name}`}
        style={{ width: '100%', maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0, marginBottom: '16px', color: 'var(--color-text-primary)' }}>Edit {name}</h2>
        <div className="edit-tabs">
          <button className={`edit-tab ${tab === 'general' ? 'active' : ''}`} onClick={() => setTab('general')}>General</button>
          <button className={`edit-tab ${tab === 'ivs' ? 'active' : ''}`} onClick={() => setTab('ivs')}>{ivSystem === 'dv' ? 'DVs' : 'IVs'}</button>
          <button className={`edit-tab ${tab === 'evs' ? 'active' : ''}`} onClick={() => setTab('evs')}>{evSystem === 'stat_exp' ? 'Stat Exp' : 'EVs'}</button>
          <button className={`edit-tab ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>Stats</button>
        </div>

        {tab === 'ivs' && <IVCalculatorTab pokemon={pokemon} gameFileId={gameFileId} system={ivSystem} onClose={onClose} />}
        {tab === 'evs' && <EVCalculatorTab pokemon={pokemon} gameFileId={gameFileId} system={evSystem} onClose={onClose} />}
        {tab === 'stats' && <StatsTab pokemon={pokemon} gameFileId={gameFileId} onClose={onClose} />}

        {tab === 'general' && (
          <form onSubmit={save}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '16px' }}>
              <Field id="edit-nickname" title="Nickname">
                <input id="edit-nickname" className="input" type="text" value={nickname} maxLength={15}
                  onChange={(e) => setNickname(e.target.value.slice(0, 15))} style={{ width: '100%' }} />
              </Field>
              <Field id="edit-level" title="Level">
                <input id="edit-level" className="input" type="number" value={levelInput}
                  onChange={(e) => setLevelInput(e.target.value)}
                  style={{ width: '100%', borderColor: badLevel ? '#F87171' : undefined, borderWidth: badLevel ? '2px' : undefined }} />
                {badLevel && <p style={{ marginTop: '4px', fontSize: '0.75rem', color: '#F87171' }}>Level must be between 1 and 100</p>}
              </Field>
              <Field id="edit-status" title="Status">
                <select id="edit-status" className="input" value={status}
                  onChange={(e) => setStatus(e.target.value as StatusValue | '')} style={{ width: '100%' }}>
                  <option value={Status.PARTY}>Party</option>
                  <option value={Status.STORED}>Stored</option>
                  <option value={Status.FAINTED}>Fainted</option>
                </select>
              </Field>
              {/* Natures and abilities arrived in Gen 3. */}
              {generation >= 3 && (<>
              <Field id="edit-nature" title="Nature">
                <select id="edit-nature" className="input" value={nature}
                  onChange={(e) => setNature(e.target.value as NatureValue | '')} style={{ width: '100%' }}>
                  <option value="">None</option>
                  {Object.values(Nature).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </Field>
              <Field id="edit-ability" title="Ability">
                {info?.abilities && info.abilities.length > 0 ? (
                  <select id="edit-ability" className="input" value={ability}
                    onChange={(e) => setAbility(e.target.value)} style={{ width: '100%' }}>
                    <option value="">None</option>
                    {info.abilities.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                ) : (
                  <input id="edit-ability" className="input" type="text" value={ability} placeholder="Enter ability"
                    onChange={(e) => setAbility(e.target.value)} style={{ width: '100%' }} />
                )}
              </Field>
              </>)}
              {generation >= 2 && (
              <Field id="edit-gender" title="Gender">
                <select id="edit-gender" className="input" value={gender}
                  onChange={(e) => setGender(e.target.value)} style={{ width: '100%' }}>
                  <option value="">None</option>
                  <option value="m">Male</option>
                  <option value="f">Female</option>
                </select>
              </Field>
              )}
              <Field title="Held Item">
                <ItemSearchInput value={heldItem} onChange={setHeldItem} placeholder="Search item..." gameName={gameName} />
              </Field>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <span style={{ ...label, marginBottom: '8px' }}>Moves</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
                {[0, 1, 2, 3].map((i) => (
                  <MoveSearchInput
                    key={i}
                    value={moves[i] ?? ''}
                    onChange={(slug) => setMoves(prev => prev.map((m, idx) => (idx === i ? slug : m)))}
                    generation={generation}
                    gameName={gameName}
                    placeholder={`Move ${i + 1}`}
                    excludeNames={moves.filter((m, idx) => idx !== i && m)}
                  />
                ))}
              </div>
            </div>

            {error && (
              <div role="alert" style={{
                marginBottom: '12px', padding: '10px', backgroundColor: '#FEE2E2', border: '1px solid #F87171',
                borderRadius: '8px', color: '#B91C1C', fontSize: '0.85rem',
              }}>{error}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '8px' }}>
              <button type="button" className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={update.isPending} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>
                {update.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
