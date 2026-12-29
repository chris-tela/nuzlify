import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DeleteAccountPage } from './DeleteAccountPage';

const auth = vi.hoisted(() => ({
  user: { username: 'ash' } as { username: string } | null,
  isAuthenticated: true,
  deleteAccount: vi.fn(),
}));
vi.mock('@nuzlify/shared/hooks/useAuth', () => ({ useAuth: () => auth }));

const show = () => render(<MemoryRouter><DeleteAccountPage /></MemoryRouter>);

afterEach(cleanup);

beforeEach(() => {
  auth.isAuthenticated = true;
  auth.deleteAccount.mockReset().mockResolvedValue(undefined);
});

test('deletes only after DELETE is typed', async () => {
  show();
  const button = screen.getByRole('button', { name: /delete my account/i });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/type delete/i), { target: { value: 'DELETE' } });
  fireEvent.click(button);
  expect(await screen.findByRole('status')).toHaveTextContent(/have been deleted/i);
  expect(auth.deleteAccount).toHaveBeenCalledOnce();
});

test('says so when deletion fails', async () => {
  auth.deleteAccount.mockRejectedValue(new Error('No connection'));
  show();
  fireEvent.change(screen.getByLabelText(/type delete/i), { target: { value: 'DELETE' } });
  fireEvent.click(screen.getByRole('button', { name: /delete my account/i }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByRole('status')).toBeNull();
});

test('signed-out visitors still see what is deleted and how', () => {
  auth.isAuthenticated = false;
  show();
  expect(screen.getByText('What is deleted')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login?from=/delete-account');
});
