/**
 * Theme Toggle Component
 * Button to switch between dark and light mode
 * - Desktop: fixed top-right, always visible
 * - Mobile: hidden in App; only shown inline in NavBar on /game-files (next to ? icon)
 */
import { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';

type ThemeToggleProps = {
  /** When true, renders inline (no fixed positioning). Used in NavBar on mobile /game-files. */
  inline?: boolean;
};

export const ThemeToggle = ({ inline = false }: ThemeToggleProps) => {
  const { theme, toggleTheme } = useTheme();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 640);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // On mobile, hide the fixed button entirely (it's shown inline in NavBar on /game-files only)
  if (!inline && isMobile) {
    return null;
  }

  return (
    <button
      onClick={toggleTheme}
      style={{
        ...(inline ? {} : { position: 'fixed', top: '12px', right: '20px', zIndex: 1000 }),
        padding: isMobile ? '8px' : '8px 12px',
        backgroundColor: 'var(--color-bg-card)',
        border: '2px solid var(--color-border)',
        borderRadius: '8px',
        color: 'var(--color-text-primary)',
        fontSize: '14px',
        fontWeight: '600',
        cursor: 'pointer',
        transition: 'all 150ms ease',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        boxShadow: 'var(--shadow-md)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
      }}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      {theme === 'dark' ? (
        <>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
          </svg>
          {!isMobile && <span>Light Mode</span>}
        </>
      ) : (
        <>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
          {!isMobile && <span>Dark Mode</span>}
        </>
      )}
    </button>
  );
};

