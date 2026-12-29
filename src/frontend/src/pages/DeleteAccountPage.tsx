/** Account deletion, reachable signed out as well: Google Play links here from the store listing. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@nuzlify/shared/hooks/useAuth';
import { getErrorMessage } from '@nuzlify/shared/utils/errorHandler';
import legal from '../data/legal.json';
import { LegalLayout } from '../components/LegalLayout';

export const DeleteAccountPage = () => {
  const { user, isAuthenticated, deleteAccount } = useAuth();
  const [typed, setTyped] = useState('');
  const [state, setState] = useState<'idle' | 'deleting' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setError(null);
    setState('deleting');
    try {
      await deleteAccount();
      setState('done');
    } catch (err) {
      setError(getErrorMessage(err));
      setState('idle');
    }
  };

  return (
    <LegalLayout text={legal.deletion} path="/delete-account">
      <div className="card" style={{ padding: '24px', marginTop: '32px' }}>
        {state === 'done' ? (
          <p role="status" style={{ margin: 0 }}>Your account and all of its data have been deleted.</p>
        ) : !isAuthenticated ? (
          <Link to="/login?from=/delete-account" className="btn btn-primary">Sign in to delete your account</Link>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void handleDelete(); }}>
            <p style={{ marginTop: 0 }}>Signed in as <strong>{user?.username}</strong>.</p>
            <label htmlFor="confirm-delete">Type DELETE to confirm</label>
            <input
              id="confirm-delete"
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              style={{ display: 'block', margin: '8px 0 16px' }}
            />
            {error && <p role="alert" style={{ color: 'var(--color-error-text)' }}>{error}</p>}
            <button type="submit" className="btn btn-danger" disabled={typed !== 'DELETE' || state === 'deleting'}>
              {state === 'deleting' ? 'Deleting…' : 'Delete my account'}
            </button>
          </form>
        )}
      </div>
    </LegalLayout>
  );
};
