/**
 * NavBar Component
 * Persistent top navigation bar for authenticated pages
 * Responsive: stacks vertically on mobile
 */
import { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useGameFile } from '../hooks/useGameFile';
import { useAuth } from '../hooks/useAuth';
import { ThemeToggle } from './ThemeToggle';
import { DISCORD_INVITE_URL } from './DiscordIcon';
import { formatGameName } from '../utils/formatGameName';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', shortLabel: 'Dash' },
  { path: '/team', label: 'Team', shortLabel: 'Team' },
  { path: '/routes', label: 'Routes', shortLabel: 'Routes' },
  { path: '/gyms', label: 'Gyms', shortLabel: 'Gyms' },
  { path: '/trainers', label: 'Trainers', shortLabel: 'Train' },
  { path: '/damage-calculator', label: 'Damage Calc', shortLabel: 'Calc' },
];

function DiscordNavLink({ isMobile }: { isMobile: boolean }) {
  return (
    <a
      href={DISCORD_INVITE_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="Join our Discord"
      aria-label="Join our Discord server"
      style={{
        flex: 'none',
        width: isMobile ? '32px' : '28px',
        height: isMobile ? 'auto' : '28px',
        padding: isMobile ? '10px 0' : '0',
        borderRadius: isMobile ? '0' : '50%',
        border: isMobile ? 'none' : '2px solid var(--color-border)',
        backgroundColor: 'transparent',
        color: 'var(--color-text-secondary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textDecoration: 'none',
        flexShrink: 0,
        transition: 'color 150ms ease, border-color 150ms ease, background-color 150ms ease, transform 150ms ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = '#5865F2';
        e.currentTarget.style.borderColor = 'rgba(88, 101, 242, 0.55)';
        e.currentTarget.style.backgroundColor = 'rgba(88, 101, 242, 0.1)';
        e.currentTarget.style.transform = 'translateY(-1px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = 'var(--color-text-secondary)';
        e.currentTarget.style.borderColor = 'var(--color-border)';
        e.currentTarget.style.backgroundColor = 'transparent';
        e.currentTarget.style.transform = 'translateY(0)';
      }}
    >
      <svg width={isMobile ? 18 : 16} height={isMobile ? 18 : 16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
      </svg>
    </a>
  );
}

export const NavBar = () => {
  const location = useLocation();
  const { currentGameFile } = useGameFile();
  const { isAuthenticated } = useAuth();
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isGameFilesPage = location.pathname === '/game-files';
  const showNav = currentGameFile && !isGameFilesPage;

  return (
    <nav style={{
      position: 'sticky',
      top: 0,
      zIndex: 100,
      backgroundColor: 'var(--color-bg-card)',
      borderBottom: '2px solid var(--color-border)',
      boxShadow: 'var(--shadow-sm)',
      display: 'flex',
      justifyContent: 'center',
      minHeight: isMobile ? 'auto' : '56px',
    }}>
    <div style={{
      display: 'flex',
      flexDirection: isMobile ? 'column' : 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: isMobile ? '0' : '24px',
      width: '100%',
      maxWidth: '1300px',
      padding: isMobile ? '0' : '0 20px',
    }}>
      {/* Top row: Brand + game name */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: isMobile ? '8px' : '12px',
        padding: isMobile ? '8px 12px' : '0',
        width: isMobile ? '100%' : 'auto',
        justifyContent: isMobile ? 'center' : 'flex-start',
        boxSizing: 'border-box',
      }}>
        <Link
          to="/game-files"
          style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: isMobile ? '0.6rem' : '0.7rem',
            color: 'var(--color-pokemon-primary)',
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          Nuzlocke Tracker
        </Link>
        {showNav && (
          <span style={{
            fontSize: isMobile ? '0.7rem' : '0.75rem',
            color: 'var(--color-text-secondary)',
            borderLeft: '1px solid var(--color-border)',
            paddingLeft: isMobile ? '8px' : '12px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: isMobile ? '120px' : '200px',
          }}>
            {currentGameFile.game_name ? formatGameName(currentGameFile.game_name) : 'Unknown Game'}
          </span>
        )}
        {!showNav && location.pathname === '/damage-calculator' && (
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            style={{
              fontSize: isMobile ? '0.55rem' : '0.65rem',
              fontFamily: 'var(--font-pokemon)',
              fontWeight: 600,
              color: 'var(--color-pokemon-primary)',
              textDecoration: 'none',
              borderLeft: '1px solid var(--color-border)',
              paddingLeft: isMobile ? '8px' : '12px',
              whiteSpace: 'nowrap',
            }}
          >
            {isAuthenticated ? 'Dashboard' : 'Login'}
          </Link>
        )}
        {!showNav && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
            {isMobile && (
              <ThemeToggle inline />
            )}
            <DiscordNavLink isMobile={isMobile} />
            <Link
              to="/info"
              title="Info"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                border: `2px solid ${location.pathname === '/info' ? 'var(--color-pokemon-primary)' : 'var(--color-border)'}`,
                backgroundColor: location.pathname === '/info' ? 'var(--color-bg-light)' : 'transparent',
                color: location.pathname === '/info' ? 'var(--color-pokemon-primary)' : 'var(--color-text-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
                fontSize: '0.8rem',
                fontWeight: 700,
                flexShrink: 0,
                transition: 'all 150ms ease',
              }}
            >
              ?
            </Link>
          </div>
        )}
      </div>

      {/* Nav links + info icon */}
      {showNav && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: isMobile ? '0' : '4px',
          width: isMobile ? '100%' : 'auto',
          borderTop: isMobile ? '1px solid var(--color-border)' : 'none',
        }}>
          {NAV_ITEMS.map(item => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  flex: isMobile ? 1 : 'none',
                  padding: isMobile ? '10px 0' : '8px 14px',
                  borderRadius: isMobile ? '0' : 'var(--radius-md)',
                  fontSize: isMobile ? '0.55rem' : '0.65rem',
                  fontFamily: 'var(--font-pokemon)',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? 'var(--color-pokemon-primary)' : 'var(--color-text-primary)',
                  backgroundColor: isActive
                    ? 'var(--color-bg-light)'
                    : 'transparent',
                  borderBottom: isMobile && isActive ? '2px solid var(--color-pokemon-primary)' : isMobile ? '2px solid transparent' : 'none',
                  textDecoration: 'none',
                  transition: 'all 150ms ease',
                  whiteSpace: 'nowrap',
                  textAlign: 'center',
                }}
              >
                {isMobile ? item.shortLabel : item.label}
              </Link>
            );
          })}
          <Link
            to="/info"
            title="Info"
            style={{
              flex: isMobile ? 'none' : 'none',
              width: isMobile ? '32px' : '28px',
              height: isMobile ? 'auto' : '28px',
              padding: isMobile ? '10px 0' : '0',
              borderRadius: isMobile ? '0' : '50%',
              border: isMobile ? 'none' : `2px solid ${location.pathname === '/info' ? 'var(--color-pokemon-primary)' : 'var(--color-border)'}`,
              backgroundColor: location.pathname === '/info' ? 'var(--color-bg-light)' : 'transparent',
              color: location.pathname === '/info' ? 'var(--color-pokemon-primary)' : 'var(--color-text-secondary)',
              borderBottom: isMobile && location.pathname === '/info' ? '2px solid var(--color-pokemon-primary)' : isMobile ? '2px solid transparent' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textDecoration: 'none',
              fontSize: isMobile ? '0.9rem' : '0.8rem',
              fontWeight: 700,
              flexShrink: 0,
              transition: 'all 150ms ease',
            }}
          >
            ?
          </Link>
        </div>
      )}
    </div>
    </nav>
  );
};
