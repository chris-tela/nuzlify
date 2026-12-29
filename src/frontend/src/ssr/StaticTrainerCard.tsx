// Stand-in for components/TrainerCard in the build-time guide render only
// (aliased in vite.config.ts when isSsrBuild). The real card fetches move
// details and lays itself out with CSS; crawlers and the Markdown copy need the
// team as plain data, so this renders a heading and a table instead.
import type { Trainer } from '@nuzlify/shared/types/trainer';

const titleCase = (s: string) => s.replace(/(^|[\s-])([a-z])/g, (_, sep: string, c: string) => sep + c.toUpperCase());

function heading(trainer: Trainer): string {
  const notes = [
    trainer.starter_filter ? `if you chose ${trainer.starter_filter}` : null,
    trainer.version_filter ? `${titleCase(trainer.version_filter)} only` : null,
    trainer.difficulty ? `${titleCase(trainer.difficulty)} mode` : null,
  ].filter(Boolean);
  const name = trainer.trainer_name.replace(/&/g, ' & ').replace(/\s+/g, ' ').trim();
  return `${name}${trainer.location ? ` (${trainer.location})` : ''}${notes.length ? `, ${notes.join(', ')}` : ''}`;
}

export function TrainerCard({ trainer }: { trainer: Trainer | null | undefined; [prop: string]: unknown }) {
  if (!trainer) return null;
  const team = trainer.pokemon ?? [];
  return (
    <section>
      <h3>{heading(trainer)}</h3>
      <table>
        <thead>
          <tr>
            <th>Pokémon</th>
            <th>Level</th>
            <th>Type</th>
            <th>Ability</th>
            <th>Item</th>
            <th>Nature</th>
            <th>Moves</th>
          </tr>
        </thead>
        <tbody>
          {team.map((p, i) => (
            <tr key={i}>
              <td>{p.name}</td>
              <td>{p.level}</td>
              <td>{(p.types ?? []).map(titleCase).join('/') || '–'}</td>
              <td>{p.ability || '–'}</td>
              <td>{p.item || '–'}</td>
              <td>{p.nature || '–'}</td>
              <td>{p.moves?.length ? p.moves.join(', ') : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default TrainerCard;
