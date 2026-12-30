import { Fragment, type ReactNode } from 'react';
import { hideMissingSprite, resolvePokemonSpriteUrl } from '../../utils/spriteResolvers';
import { Paragraph, SectionHeading } from './GuideComponents';
import type { GuaranteedEncounterData } from './guaranteedData';
import {
  chainAnswer,
  chainQuestion,
  chainRows,
  directAnswer,
  directQuestion,
} from './guaranteedSeo';

const MAX_PLACES = 6;

const cell = { padding: '8px 12px 8px 0', verticalAlign: 'top' } as const;
const headRow = { textAlign: 'left', color: 'var(--color-text-secondary)' } as const;
const bodyRow = {
  borderTop: '1px solid var(--color-border)',
  color: 'var(--color-text-primary)',
} as const;
const table = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '0.85rem',
  lineHeight: 1.5,
} as const;
const muted = { color: 'var(--color-text-secondary)' } as const;
const subheading = {
  fontSize: '1rem',
  color: 'var(--color-text-primary)',
  margin: '20px 0 8px',
} as const;

/** The name is always written next to it, so the alt text stays empty. */
function Sprite({ pokemon, size }: { pokemon: string; size: number }) {
  const file = pokemon.replace(/^Alolan (.+)$/, '$1-alola');
  return (
    <img
      src={resolvePokemonSpriteUrl(file) ?? undefined}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      style={{
        imageRendering: 'pixelated',
        objectFit: 'contain',
        verticalAlign: 'middle',
        // The files have a wide empty border, so let it overlap the text's spacing.
        margin: `${-size / 6}px ${-size / 12}px ${-size / 6}px ${-size / 6}px`,
      }}
      {...hideMissingSprite}
    />
  );
}

/** "A, B or C", each with its sprite. */
function PokemonOrList({ names }: { names: string[] }) {
  return names.map((name, i) => (
    <Fragment key={name}>
      {i > 0 && (i === names.length - 1 ? ' or ' : ', ')}
      <span style={{ whiteSpace: 'nowrap' }}>
        <Sprite pokemon={name} size={40} />
        {name}
      </span>
    </Fragment>
  ));
}

function placeList(places: string[]) {
  const extra = places.length - MAX_PLACES;
  return extra > 1
    ? `${places.slice(0, MAX_PLACES).join(', ')} and ${extra} more places`
    : places.join(', ');
}

function Name({ pokemon, versions }: { pokemon: string; versions?: string[] }) {
  return (
    <td style={cell}>
      <span style={{ whiteSpace: 'nowrap' }}>
        <Sprite pokemon={pokemon} size={60} /> <strong>{pokemon}</strong>
      </span>
      {versions && <span style={muted}> ({versions.join(', ')} only)</span>}
    </td>
  );
}

/** The "Guaranteed Encounters" section. Children are notes for this game. */
export function GuaranteedEncounters({
  data,
  slug,
  children,
}: {
  data: GuaranteedEncounterData;
  /** The guide's slug, which names the game in the headings. */
  slug: string;
  children?: ReactNode;
}) {
  return (
    <>
      <SectionHeading id="guaranteed-encounters" title="Guaranteed Encounters" />
      <Paragraph>
        With the dupes clause, a Pokemon whose evolution line you already own doesn't count as your
        encounter. If you own every line a place can give you except one, that last line is
        guaranteed. Each name below stands for its whole line, so Magikarp also covers Gyarados.
      </Paragraph>
      <Paragraph>
        These tables assume one encounter per full area, with every floor counted together, and they
        leave out gifts, swarms and other special encounters. You have to use the method listed.
        Keep each area's encounter unused until you get there, and carry Repels so a wild Pokemon in
        the grass doesn't take it first.
      </Paragraph>
      {children}

      <h3 style={subheading}>{directQuestion(slug)}</h3>
      <Paragraph>{directAnswer(data)}</Paragraph>
      <div className="card" style={{ padding: '12px 16px', margin: '12px 0', overflowX: 'auto' }}>
        <table style={table}>
          <thead>
            <tr style={headRow}>
              <th style={cell}>Pokemon</th>
              <th style={cell}>Method and place</th>
            </tr>
          </thead>
          <tbody>
            {data.direct.map((d) => (
              <tr key={`${d.pokemon}-${d.versions}`} style={bodyRow}>
                <Name pokemon={d.pokemon} versions={d.versions} />
                <td style={cell}>
                  {d.spots.map((s) => (
                    <div key={s.how}>
                      <span style={muted}>{s.how}:</span> {`${placeList(s.where)}. `}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 style={subheading}>{chainQuestion(slug)}</h3>
      <Paragraph>{chainAnswer(data)}</Paragraph>
      <Paragraph>
        Catch the setup encounters in order. It doesn't matter which Pokemon each one gives you. If
        you already own some of them the guarantee still holds, and you can skip a step once you own
        everything it lists. A place only gives one encounter, so two setups that share a place
        can't both be done. Each Pokemon has one short setup here, not every possible one, and
        setups longer than five catches are left out.
      </Paragraph>
      <div className="card" style={{ padding: '12px 16px', margin: '12px 0', overflowX: 'auto' }}>
        <table style={table}>
          <thead>
            <tr style={headRow}>
              <th style={cell}>Pokemon</th>
              <th style={cell}>Where</th>
              <th style={cell}>Catch these first</th>
            </tr>
          </thead>
          <tbody>
            {chainRows(data.chains).map((setups) => (
              <tr key={`${setups[0].pokemon}-${setups[0].where}-${setups[0].how}`} style={bodyRow}>
                <Name
                  pokemon={setups[0].pokemon}
                  versions={setups.length === 1 ? setups[0].versions : undefined}
                />
                <td style={cell}>
                  {setups[0].where} <span style={muted}>({setups[0].how})</span>
                </td>
                <td style={cell}>
                  {setups.map((c, n) => (
                    <div key={n} style={n > 0 ? { marginTop: '10px' } : undefined}>
                      {setups.length > 1 && (
                        <div>
                          <strong>{c.versions?.join(', ')}:</strong>{' '}
                        </div>
                      )}
                      {/* The number and full stop are text so the steps stay apart in the Markdown copy. */}
                      {c.first.map((s, i) => (
                        <div key={`${s.where}-${s.how}`}>
                          {`${i + 1}. ${s.where} `}
                          <span style={muted}>({s.how})</span>
                          {': '}
                          <PokemonOrList names={s.pool} />
                          {'. '}
                        </div>
                      ))}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
