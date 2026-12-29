/**
 * NavBar Component
 * Persistent top navigation bar for authenticated pages
 * Responsive: stacks vertically on mobile
 */
import { useState, useEffect, type ReactNode } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useGameFile } from '@nuzlify/shared/hooks/useGameFile';
import { useAuth } from '@nuzlify/shared/hooks/useAuth';
import { ThemeToggle } from './ThemeToggle';
import { DiscordIcon, DISCORD_INVITE_URL } from './DiscordIcon';
import { GitHubIcon, GITHUB_REPO_URL } from './GitHubIcon';
import { formatGameName } from '@nuzlify/shared/utils/formatGameName';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', shortLabel: 'Dash' },
  { path: '/team', label: 'Team', shortLabel: 'Team' },
  { path: '/routes', label: 'Routes', shortLabel: 'Routes' },
  { path: '/gyms', label: 'Gyms', shortLabel: 'Gyms' },
  { path: '/trainers', label: 'Trainers', shortLabel: 'Train' },
  { path: '/damage-calculator', label: 'Damage Calc', shortLabel: 'Calc' },
];

function SocialNavLink({ isMobile, href, title, label, hoverColor, hoverBorder, hoverBg, children }: {
  isMobile: boolean;
  href: string;
  title: string;
  label: string;
  hoverColor: string;
  hoverBorder: string;
  hoverBg: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      aria-label={label}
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
        e.currentTarget.style.color = hoverColor;
        e.currentTarget.style.borderColor = hoverBorder;
        e.currentTarget.style.backgroundColor = hoverBg;
        e.currentTarget.style.transform = 'translateY(-1px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = 'var(--color-text-secondary)';
        e.currentTarget.style.borderColor = 'var(--color-border)';
        e.currentTarget.style.backgroundColor = 'transparent';
        e.currentTarget.style.transform = 'translateY(0)';
      }}
    >
      {children}
    </a>
  );
}

function DiscordNavLink({ isMobile }: { isMobile: boolean }) {
  return (
    <SocialNavLink
      isMobile={isMobile}
      href={DISCORD_INVITE_URL}
      title="Join our Discord"
      label="Join our Discord server"
      hoverColor="#5865F2"
      hoverBorder="rgba(88, 101, 242, 0.55)"
      hoverBg="rgba(88, 101, 242, 0.1)"
    >
      <DiscordIcon size={isMobile ? 18 : 16} />
    </SocialNavLink>
  );
}

function GitHubNavLink({ isMobile }: { isMobile: boolean }) {
  return (
    <SocialNavLink
      isMobile={isMobile}
      href={GITHUB_REPO_URL}
      title="Nuzlify on GitHub"
      label="View Nuzlify on GitHub"
      hoverColor="var(--color-text-primary)"
      hoverBorder="var(--color-text-secondary)"
      hoverBg="var(--color-bg-light)"
    >
      <GitHubIcon size={isMobile ? 18 : 16} />
    </SocialNavLink>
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
            <GitHubNavLink isMobile={isMobile} />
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
