/**
 * Handles OAuth redirects and token extraction
 */
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@nuzlify/shared/hooks/useAuth';

export const AuthCallbackPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const handleCallback = async () => {
      const code = searchParams.get('code');
      const error = searchParams.get('error');

      if (error) {
        navigate('/login?error=' + encodeURIComponent(error));
        return;
      }

      if (code) {
        // Auth code is exchanged by AuthContext's useEffect
        // Wait for auth state to update, then navigate
        const checkAuth = () => {
          if (isAuthenticated) {
            const returnTo = sessionStorage.getItem('returnTo') || '/game-files';
            sessionStorage.removeItem('returnTo');
            navigate(returnTo);
          } else {
            setTimeout(checkAuth, 100);
          }
        };
        setTimeout(checkAuth, 200);
      } else {
        navigate('/login');
      }
    };

    handleCallback();
  }, [searchParams, navigate, isAuthenticated]);

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: 'var(--color-bg-light)',
      flexDirection: 'column',
      gap: '20px',
    }}>
      <div style={{
        fontSize: '18px',
        color: 'var(--color-text-secondary)',
        fontWeight: '600',
      }}>
        Completing authentication...
      </div>
      <div style={{
        width: '40px',
        height: '40px',
        border: '4px solid #E5E7EB',
        borderTop: '4px solid var(--color-pokemon-red)',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
      }} />
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

