import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SaveFileUpload } from './SaveFileUpload';

afterEach(cleanup);

const fileNamed = (name: string, size = 0x80000) => new File([new Uint8Array(size)], name);

const dropZone = () => screen.getByText(/click to browse/i);

test.each(['main', 'game.srm', 'game.sa1', 'game.dat', 'game.sav'])(
  'a dropped file named %s is passed on for content detection',
  (name) => {
    const onFileSelected = vi.fn();
    render(<SaveFileUpload onFileSelected={onFileSelected} />);
    fireEvent.drop(dropZone(), { dataTransfer: { files: [fileNamed(name)] } });
    expect(onFileSelected).toHaveBeenCalledWith(expect.objectContaining({ name }));
  },
);

test('files over 1 MB are refused before upload', () => {
  const onFileSelected = vi.fn();
  render(<SaveFileUpload onFileSelected={onFileSelected} />);
  fireEvent.drop(dropZone(), { dataTransfer: { files: [fileNamed('main', 1024 * 1024 + 1)] } });
  expect(onFileSelected).not.toHaveBeenCalled();
  expect(screen.getByText(/too large/i)).toBeInTheDocument();
});

// Plan Task 26: the file picker still hides files that aren't .sav/.dsv, so
// a 3DS "main" export can't be picked (dropping it works). This test is
// expected to fail until Task 26 removes the filter; then drop `.fails`.
test.fails('the file picker lets you choose a file with any name (Task 26)', () => {
  const { container } = render(<SaveFileUpload onFileSelected={vi.fn()} />);
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  expect(input.getAttribute('accept') ?? '').toBe('');
});
