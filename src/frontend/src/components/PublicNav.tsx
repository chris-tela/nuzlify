import { Link } from 'react-router-dom';

export function PublicNav() {
  return (
    <nav
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px 32px',
        maxWidth: '1200px',
        margin: '0 auto',
      }}
    >
      <Link
        to="/"
        style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '0.9rem',
          color: 'var(--color-text-primary)',
          textDecoration: 'none',
        }}
      >
        Nuzlocke Tracker
      </Link>
    </nav>
  );
}
