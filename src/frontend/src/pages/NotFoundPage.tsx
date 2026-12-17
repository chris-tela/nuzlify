import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { PublicNav } from '../components/PublicNav';
import { AppFooter } from '../components/AppFooter';

export function NotFoundPage() {
  usePageMeta({
    title: 'Page Not Found | Nuzlify',
    description: 'The page you are looking for does not exist.',
    noindex: true,
  });

  return (
    <>
      <PublicNav />
      <div style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px',
        textAlign: 'center',
        backgroundColor: 'var(--color-bg-light)',
      }}>
        <h1 style={{ fontFamily: 'var(--font-pixel)', fontSize: 'clamp(1.2rem, 3vw, 2rem)', marginBottom: '16px' }}>
          404
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: '24px' }}>
          This page doesn't exist.
        </p>
        <Link to="/" style={{ color: 'var(--color-purple)' }}>
          Back to Home
        </Link>
      </div>
      <AppFooter />
    </>
  );
}
