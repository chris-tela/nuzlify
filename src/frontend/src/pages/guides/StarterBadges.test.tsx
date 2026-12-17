import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StarterTypes, StarterVerdict, type StarterVerdictName } from './StarterBadges';

describe('StarterTypes', () => {
  it('uses the trainer-card type pills, one per type', () => {
    const { container } = render(<StarterTypes types={['Grass', 'Poison']} />);
    expect([...container.querySelectorAll('.badge-type')].map((b) => b.textContent)).toEqual(['GRASS', 'POISON']);
  });
});

describe('StarterVerdict', () => {
  it.each<StarterVerdictName>(['Recommended', 'Strong', 'Solid', 'Challenging'])('renders %s with its label', (verdict) => {
    render(<StarterVerdict verdict={verdict} />);
    expect(screen.getByText(verdict)).toBeTruthy();
  });
});
