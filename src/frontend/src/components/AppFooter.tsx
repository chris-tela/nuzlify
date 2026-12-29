/**
 * App Footer
 * Small centered footer shown on login and authenticated routes
 */
import { Link } from 'react-router-dom';
import { APP_VERSION } from '../data/changelog';
import { DiscordIcon, DISCORD_INVITE_URL } from './DiscordIcon';
import { GitHubIcon, GITHUB_REPO_URL } from './GitHubIcon';

export function AppFooter() {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '12px',
        fontSize: '0.75rem',
        color: 'var(--color-text-secondary)',
      }}
    >
      Nuzlocke Tracker v{APP_VERSION}
      <span style={{ margin: '0 6px' }}>·</span>
      <Link
        to="/faq"
        style={{
          color: 'var(--color-text-secondary)',
          textDecoration: 'none',
          transition: 'color 150ms ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = 'var(--color-text-primary)';
          e.currentTarget.style.textDecoration = 'underline';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = 'var(--color-text-secondary)';
          e.currentTarget.style.textDecoration = 'none';
        }}
      >
        FAQ
      </Link>
      {[['/privacy', 'Privacy'], ['/support', 'Support'], ['/delete-account', 'Delete account']].map(([to, label]) => (
        <span key={to}>
          <span style={{ margin: '0 6px' }}>·</span>
          <Link className="app-footer-social" to={to}>{label}</Link>
        </span>
      ))}
      <span style={{ margin: '0 6px' }}>·</span>
      <a className="app-footer-social" href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">
        <DiscordIcon size={12} />
        Discord
      </a>
      <span style={{ margin: '0 6px' }}>·</span>
      <a className="app-footer-social" href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
        <GitHubIcon size={12} />
        GitHub
      </a>
      <div
        style={{
          marginTop: '4px',
          fontSize: '0.65rem',
          color: 'var(--color-text-secondary)',
          opacity: 0.7,
        }}
      >
        Nuzlify is an unofficial fan project, not affiliated with, endorsed, or sponsored by Nintendo, Game Freak, or The Pokémon Company. Pokémon and Pokémon character names are trademarks of Nintendo.
      </div>
    </div>
  );
}
