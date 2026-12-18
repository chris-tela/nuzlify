import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ChangelogModal, isMajorRelease } from './ChangelogModal';
import { ChangeText } from './ChangeText';
import { APP_VERSION, changelog } from '../data/changelog';

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));

beforeEach(() => { localStorage.clear(); });
afterEach(cleanup);

test('only a x.0.0 release with highlights gets the title box', () => {
  expect(isMajorRelease({ version: '3.0.0', date: '', title: 'T', highlights: [{ title: 'a', body: 'b' }], changes: [] })).toBe(true);
  expect(isMajorRelease({ version: '3.0.0', date: '', title: 'T', changes: [] })).toBe(false);
  expect(isMajorRelease({ version: '2.16.0', date: '', title: 'T', highlights: [{ title: 'a', body: 'b' }], changes: [] })).toBe(false);
});

test('the current release lists all its changes; only a major release opens with the title box', () => {
  const current = changelog.find(e => e.version === APP_VERSION)!;
  expect(current).toBeDefined();
  render(<ChangelogModal />);
  if (isMajorRelease(current)) {
    expect(screen.getByTestId('release-title-box')).toBeInTheDocument();
    expect(screen.getByLabelText(current.title)).toBeInTheDocument();
    for (const h of current.highlights ?? []) expect(screen.getByText(h.title)).toBeInTheDocument();
  } else {
    expect(screen.queryByTestId('release-title-box')).not.toBeInTheDocument();
  }
  const items = screen.getAllByRole('listitem').map(li => li.textContent);
  for (const c of current.changes) expect(items).toContain(c);
});

test('a URL in a release note is rendered as a link', () => {
  render(<ul><li><ChangeText text="Code is on GitHub: https://github.com/chris-tela/nuzlify" /></li></ul>);
  expect(screen.getByRole('link', { name: 'https://github.com/chris-tela/nuzlify' })).toHaveAttribute('href', 'https://github.com/chris-tela/nuzlify');
  expect(screen.getByRole('listitem').textContent).toBe('Code is on GitHub: https://github.com/chris-tela/nuzlify');
});
