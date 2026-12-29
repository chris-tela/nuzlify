import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FinishRunModal } from './FinishRunModal';
import type { RunSummary } from './runSummary';

const { renderCard, state } = vi.hoisted(() => ({
  renderCard: vi.fn(),
  state: { pokemon: [] as unknown[], loading: false, failed: false },
}));
// jsdom has no canvas, so the drawing itself is stubbed.
vi.mock('./renderCard', () => ({ renderCard }));
vi.mock('../../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }));
vi.mock('@nuzlify/shared/hooks/usePokemon', () => ({
  usePokemon: () => ({ data: state.loading ? undefined : state.pokemon, isLoading: state.loading, isError: state.failed }),
}));
vi.mock('@nuzlify/shared/hooks/useGyms', () => ({
  useGymProgress: () => ({ data: [{ gym_number: '1', location: '', badge_name: '' }], isLoading: false, isError: false }),
  useVersionGyms: () => ({ data: [{ gym_number: 1 }, { gym_number: 2 }], isLoading: false, isError: false }),
}));

const mon = (id: number, nickname: string, status: string) => ({ id, name: 'zubat', nickname, status, types: ['poison'], level: 5 });
const onClose = vi.fn();
const open = () => render(<FinishRunModal gameFileId={1} gameName="emerald" onClose={onClose} />);
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));
const lastCard = () => renderCard.mock.lastCall as [RunSummary, string];

beforeEach(() => {
  state.pokemon = [mon(1, 'Mudbud', 'Party'), mon(2, 'Biscuit', 'Stored'), mon(3, 'Brick', 'Fainted')];
  state.loading = false;
  state.failed = false;
  renderCard.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
  URL.createObjectURL = vi.fn(() => 'blob:card');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  onClose.mockClear();
});

test('won, then a fainted MVP, then a PNG to download', async () => {
  open();
  click(/Won/);
  click('Brick');
  expect(await screen.findByRole('img', { name: /Hall of Fame/i })).toHaveAttribute('src', 'blob:card');
  const [summary, theme] = lastCard();
  expect(summary).toMatchObject({ outcome: 'won', fainted: [{ name: 'Brick', isMvp: true }] });
  expect(theme).toBe('dark');
  const link = screen.getByRole('link', { name: 'Save picture' });
  expect(link).toHaveAttribute('href', 'blob:card');
  expect(link).toHaveAttribute('download', 'nuzlify-emerald-hall-of-fame.png');
});

test('wiped without an MVP', async () => {
  open();
  click(/Wiped/);
  click('Skip');
  expect(await screen.findByRole('link', { name: 'Save picture' })).toHaveAttribute('download', 'nuzlify-emerald-game-over.png');
  const [summary] = lastCard();
  expect(summary.subtitle).toBe('Wiped after 1 badge');
  expect([...summary.team, ...summary.retired, ...summary.fainted].some((m) => m.isMvp)).toBe(false);
});

test('switches the image to light', async () => {
  open();
  click(/Won/);
  click('Skip');
  await screen.findByRole('link', { name: 'Save picture' });
  click('Light');
  await vi.waitFor(() => expect(lastCard()[1]).toBe('light'));
  await screen.findByRole('link', { name: 'Save picture' });
});

test('back returns to the MVP choice', async () => {
  open();
  click(/Won/);
  click('Skip');
  await screen.findByRole('link', { name: 'Save picture' });
  click('Back');
  expect(screen.getByRole('button', { name: 'Biscuit' })).toBeInTheDocument();
});

test('the finished run fills the screen instead of the pop-up', async () => {
  open();
  click(/Won/);
  click('Skip');
  await screen.findByRole('img', { name: /Hall of Fame/i });
  expect(screen.getByRole('dialog', { name: 'Your run' })).toHaveClass('run-screen');
  expect(screen.queryByRole('dialog', { name: 'Share run' })).toBeNull();
  click('Close');
  expect(onClose).toHaveBeenCalled();
});

test('keeps showing the picture while the other theme is drawn', async () => {
  open();
  click(/Won/);
  click('Skip');
  await screen.findByRole('link', { name: 'Save picture' });
  renderCard.mockReturnValue(new Promise(() => {}));
  click('Light');
  expect(screen.getByRole('img', { name: /Hall of Fame/i })).toBeInTheDocument();
  // Saving now would hand over the dark picture.
  expect(screen.queryByRole('link', { name: 'Save picture' })).toBeNull();
});

test('says so when the image cannot be made', async () => {
  renderCard.mockRejectedValue(new Error('no canvas'));
  open();
  click(/Won/);
  click('Skip');
  expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't make the image/i);
  expect(screen.queryByRole('link', { name: 'Save picture' })).toBeNull();
});

test('waits for the run to load', () => {
  state.loading = true;
  open();
  expect(screen.queryByRole('button', { name: /Won/ })).toBeNull();
});

test('does not make a card from a run that failed to load', () => {
  state.failed = true;
  open();
  expect(screen.getByRole('alert')).toHaveTextContent(/couldn't load/i);
  expect(screen.queryByRole('button', { name: /Won/ })).toBeNull();
});

test('the page behind cannot scroll while it is open', () => {
  const { unmount } = open();
  expect(document.documentElement.style.overflow).toBe('hidden');
  unmount();
  expect(document.documentElement.style.overflow).toBe('');
});

test('the button bar follows the picture between dark and light', async () => {
  open();
  click(/Won/);
  click('Skip');
  await screen.findByRole('link', { name: 'Save picture' });
  const dialog = screen.getByRole('dialog', { name: 'Your run' });
  expect(dialog).toHaveAttribute('data-theme', 'dark');
  click('Light');
  await vi.waitFor(() => expect(dialog).toHaveAttribute('data-theme', 'light'));
});

test('Escape closes it', () => {
  open();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
});
