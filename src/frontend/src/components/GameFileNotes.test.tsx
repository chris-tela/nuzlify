import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { GameFileNotes } from './GameFileNotes';

const mutateAsync = vi.fn().mockResolvedValue({ id: 1, notes: 'dupes clause' });

vi.mock('@nuzlify/shared/hooks/useUpdateGameFile', () => ({
  useUpdateGameFile: () => ({ mutateAsync, isPending: false }),
}));

afterEach(() => {
  cleanup();
  mutateAsync.mockClear();
  vi.useRealTimers();
});

test('renders the notes heading and existing text', () => {
  render(<GameFileNotes gameFileId={1} notes="dupes clause" />);
  expect(screen.getByText('Notes')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveValue('dupes clause');
});

test('debounces save and sends the typed notes', async () => {
  vi.useFakeTimers();
  render(<GameFileNotes gameFileId={1} notes="" />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'set mode' } });
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
  expect(mutateAsync).toHaveBeenCalledWith({
    gameFileId: 1,
    update: { notes: 'set mode' },
  });
});

test('does not save when the value is unchanged after debounce', async () => {
  vi.useFakeTimers();
  render(<GameFileNotes gameFileId={1} notes="dupes clause" />);
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
  expect(mutateAsync).not.toHaveBeenCalled();
});

test('serializes overlapping saves so the latest text wins', async () => {
  vi.useFakeTimers();
  let releaseFirst: (value: unknown) => void = () => undefined;
  mutateAsync
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseFirst = resolve;
        }),
    )
    .mockResolvedValue({ id: 1, notes: 'hello world' });

  const { rerender } = render(<GameFileNotes gameFileId={1} notes="" />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hello' } });
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
  expect(mutateAsync).toHaveBeenCalledTimes(1);

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hello world' } });
  await act(async () => {
    vi.advanceTimersByTime(600);
  });
  expect(mutateAsync).toHaveBeenCalledTimes(1);

  await act(async () => {
    releaseFirst({ id: 1, notes: 'hello' });
  });
  expect(mutateAsync).toHaveBeenLastCalledWith({
    gameFileId: 1,
    update: { notes: 'hello world' },
  });

  rerender(<GameFileNotes gameFileId={1} notes="hello world" />);
});
