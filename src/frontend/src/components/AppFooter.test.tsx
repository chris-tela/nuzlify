import { expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppFooter } from './AppFooter';
import { DISCORD_INVITE_URL } from './DiscordIcon';

test('the footer links to the Discord server', () => {
  render(<MemoryRouter><AppFooter /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /discord/i })).toHaveAttribute('href', DISCORD_INVITE_URL);
});
