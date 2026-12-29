import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@nuzlify/shared/hooks/useAuth';

interface CtaButtonProps {
  size?: 'default' | 'small';
}

export function CtaButton({ size = 'default' }: CtaButtonProps) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const label = isAuthenticated ? 'Go to Dashboard' : 'Get Started';
  const target = isAuthenticated ? '/dashboard' : '/login';

  const style: CSSProperties = {
    display: 'inline-block',
    padding: size === 'small' ? '10px 20px' : '14px 36px',
    backgroundColor: '#9333EA',
    color: '#FFFFFF',
    border: '2px solid #7E22CE',
    borderRadius: 'var(--radius-lg)',
    fontFamily: 'var(--font-pokemon)',
    fontSize: '0.75rem',
    cursor: 'pointer',
    transition: 'background-color 150ms ease, transform 150ms ease',
    textDecoration: 'none',
  };

  return (
    <button
      style={style}
      onClick={() => navigate(target)}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#7E22CE';
        (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.03)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#9333EA';
        (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)';
      }}
    >
      {label}
    </button>
  );
}
