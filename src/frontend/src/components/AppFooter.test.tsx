import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppFooter } from './AppFooter';
import { DISCORD_INVITE_URL } from './DiscordIcon';
import { GITHUB_REPO_URL } from './GitHubIcon';

afterEach(cleanup);

test('the footer links to the Discord server', () => {
  render(<MemoryRouter><AppFooter /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /discord/i })).toHaveAttribute('href', DISCORD_INVITE_URL);
});

test('the footer links to the GitHub repository', () => {
  render(<MemoryRouter><AppFooter /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute('href', GITHUB_REPO_URL);
});
