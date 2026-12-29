import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import {
  formatConditionLabel,
  getConditionIcon,
  getEncounterMethodIcon,
  type ParsedEncounter,
} from '@nuzlify/shared/utils/encounterIcons';

const showRate = (rate: number, norates: boolean) => !norates && rate > 0 && rate < 100;

interface MethodLine {
  method: string;
  cond: string | null;
  rate: number;
}

/** One line per method + condition, as on the Routes list's encounter cards. */
function methodLines(e: ParsedEncounter): MethodLine[] {
  const lines: MethodLine[] = [];
  for (const m of e.methods.filter((x) => !x.special)) {
    const entries = Object.entries(m.rates);
    if (entries.length === 1 && entries[0][0] === 'default') lines.push({ method: m.method, cond: null, rate: entries[0][1] });
    else for (const [cond, rate] of entries) lines.push({ method: m.method, cond, rate });
  }
  return lines;
}

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

export function EncounterRow({
  encounter,
  norates,
  special = false,
  state,
  onCatch,
  tag,
  onLog,
}: {
  encounter: ParsedEncounter;
  norates: boolean;
  special?: boolean;
  /** On a game file: catchable rows open the catch form, owned rows are greyed (dupes clause), locked rows are plain. */
  state?: 'catchable' | 'owned' | 'locked';
  onCatch?: () => void;
  /** A short label after the name, e.g. "SoulSilver only". */
  tag?: string;
  /** Public pages: the whole row is pressable and asks the visitor to make an account. */
  onLog?: () => void;
}) {
  const level =
    encounter.minLevel > 0
      ? `Lv. ${encounter.minLevel}${encounter.maxLevel > 0 && encounter.maxLevel !== encounter.minLevel ? `-${encounter.maxLevel}` : ''}`
      : null;
  return (
    <li
      className={`place-row${state === 'catchable' ? ' is-catchable' : ''}${state === 'owned' ? ' is-owned' : ''}${onLog ? ' is-loggable' : ''}`}
      aria-disabled={state === 'owned' || undefined}
    >
      <img
        className="place-row-sprite"
        src={getPokemonSpritePath(encounter.pokemon)}
        alt=""
        loading="lazy"
        onError={(e) => {
          e.currentTarget.style.visibility = 'hidden';
        }}
      />
      <div className="place-row-main">
        <div className="place-row-top">
          <span className="place-row-name">{encounter.pokemon}</span>
          {level && <span className="place-row-level">{level}</span>}
          {tag && <span className="place-row-tag">{tag}</span>}
        </div>
        <div className="place-row-methods">
          {special
            ? encounter.methods
                .filter((m) => m.special)
                .map((m, i) => {
                  const r = m.rates.default || Object.values(m.rates)[0];
                  return (
                    <span key={i} className="place-row-special">
                      {m.special_condition ? m.special_condition.charAt(0).toUpperCase() + m.special_condition.slice(1) : 'Special'}
                      {showRate(r, norates) ? ` — ${r}%` : ''}
                    </span>
                  );
                })
            : methodLines(encounter).map((line, i) => {
                const icon = getEncounterMethodIcon(line.method);
                const condIcon = line.cond ? getConditionIcon(line.cond) : null;
                return (
                  <span key={`${line.method}-${line.cond ?? 'd'}-${i}`} className="place-row-method">
                    {icon ? (
                      <img src={icon} alt={line.method} title={titleCase(line.method)} />
                    ) : (
                      <span className="place-row-method-text">{line.method.replace(/-/g, ' ')}</span>
                    )}
                    {condIcon ? (
                      <img src={condIcon} alt={line.cond!} title={titleCase(line.cond!)} className="place-row-cond" />
                    ) : line.cond ? (
                      <span className="place-row-cond-text">{formatConditionLabel(line.cond, line.method)}</span>
                    ) : null}
                    {showRate(line.rate, norates) && <span className="place-row-rate">{line.rate}%</span>}
                  </span>
                );
              })}
        </div>
      </div>
      {state === 'catchable' && onCatch && (
        // the button's ::after covers the row, so tapping anywhere on it catches
        <button type="button" className="btn btn-outline place-row-catch" aria-label={`Catch ${encounter.pokemon}`} onClick={onCatch}>
          Catch
        </button>
      )}
      {state === 'owned' && <span className="place-row-owned">Owned</span>}
      {onLog && (
        // an empty button laid over the row, so hovering and clicking anywhere on it logs, as on a run's map
        <button type="button" className="place-row-hit" aria-label={`Log ${encounter.pokemon}`} onClick={onLog} />
      )}
    </li>
  );
}
