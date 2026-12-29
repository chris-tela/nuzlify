import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Trainer } from '@nuzlify/shared/types/trainer';
import { TrainerCard } from './StaticTrainerCard';

const trainer = {
  trainer_name: 'Rival',
  location: 'Lilycove City',
  starter_filter: 'Mudkip',
  version_filter: null,
  difficulty: null,
  pokemon: [
    { name: 'Grovyle', level: 31, types: ['grass'], ability: 'Overgrow', item: null, nature: 'Hardy', moves: ['Leaf Blade', 'Quick Attack'], poke_id: 253, stats: null },
  ],
} as unknown as Trainer;

describe('StaticTrainerCard', () => {
  it('renders the team as a table', () => {
    const html = renderToString(<TrainerCard trainer={trainer} defaultExpanded />);
    expect(html).toContain('<h3>Rival (Lilycove City), if you chose Mudkip</h3>');
    expect(html).toContain('<td>Grovyle</td><td>31</td><td>Grass</td><td>Overgrow</td><td>–</td><td>Hardy</td><td>Leaf Blade, Quick Attack</td>');
  });

  it('renders nothing without a trainer', () => {
    expect(renderToString(<TrainerCard trainer={null} />)).toBe('');
  });
});
