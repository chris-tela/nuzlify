import { DiscordIcon, DISCORD_INVITE_URL } from './DiscordIcon';
import { GitHubIcon, GITHUB_REPO_URL } from './GitHubIcon';

function GitHubLine({ marginTop }: { marginTop: string }) {
  return (
    <p style={{ margin: `${marginTop} 0 0`, fontSize: '0.8rem', color: 'var(--color-text-secondary)', textAlign: 'center' }}>
      Nuzlify is open source.{' '}
      <a className="app-footer-social" href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
        <GitHubIcon size={13} />
        View it on GitHub
      </a>
    </p>
  );
}

interface DiscordCardProps {
  variant: 'hero' | 'compact';
}

export function DiscordCard({ variant }: DiscordCardProps) {
  if (variant === 'hero') {
    return (
      <section
        style={{
          maxWidth: '640px',
          margin: '0 auto',
          padding: '64px 24px 48px',
        }}
      >
        <div
          style={{
            border: '1px solid rgba(88, 101, 242, 0.35)',
            borderRadius: 'var(--radius-lg)',
            padding: '28px 24px',
            textAlign: 'center',
            background: 'linear-gradient(145deg, rgba(88, 101, 242, 0.12) 0%, rgba(88, 101, 242, 0.04) 100%)',
            boxShadow: '0 4px 20px rgba(88, 101, 242, 0.08)',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              backgroundColor: '#5865F2',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px',
              boxShadow: '0 2px 10px rgba(88, 101, 242, 0.4)',
            }}
          >
            <DiscordIcon size={24} />
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '0.95rem',
              color: 'var(--color-text-primary)',
              margin: '0 0 10px 0',
              lineHeight: 1.6,
            }}
          >
            Join the Discord
          </h2>
          <p
            style={{
              color: 'var(--color-text-secondary)',
              fontSize: '0.95rem',
              lineHeight: 1.6,
              margin: '0 0 20px 0',
            }}
          >
            Get help, report bugs, share your runs, and stay up to date with new features.
          </p>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px 24px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#5865F2',
              color: '#fff',
              fontSize: '0.9rem',
              fontWeight: 600,
              textDecoration: 'none',
              boxShadow: '0 2px 12px rgba(88, 101, 242, 0.35)',
              transition: 'background-color 150ms ease, transform 150ms ease, box-shadow 150ms ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#4752C4';
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(88, 101, 242, 0.45)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#5865F2';
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 2px 12px rgba(88, 101, 242, 0.35)';
            }}
          >
            Join Discord Server
          </a>
          <GitHubLine marginTop="16px" />
        </div>
      </section>
    );
  }

  // variant === 'compact'
  return (
    <div
      style={{
        border: '1px solid rgba(88, 101, 242, 0.35)',
        borderRadius: 'var(--radius-md)',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        background: 'linear-gradient(145deg, rgba(88, 101, 242, 0.12) 0%, rgba(88, 101, 242, 0.04) 100%)',
        boxShadow: '0 4px 14px rgba(88, 101, 242, 0.08)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: '10px',
            backgroundColor: '#5865F2',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 2px 8px rgba(88, 101, 242, 0.45)',
          }}
        >
          <DiscordIcon size={20} />
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>
            Discord Community
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Nuzlify · Pokémon Nuzlocke Tracker
          </div>
        </div>
      </div>
      <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
        Join the server for quick bug reports, feature ideas, and help from other nuzlockers.
      </p>
      <ul
        style={{
          margin: 0,
          paddingLeft: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          fontSize: '0.8rem',
          color: 'var(--color-text-secondary)',
        }}
      >
        <li>Fast feedback from the community</li>
        <li>Share runs and get advice</li>
        <li>Updates and announcements</li>
      </ul>
      <a
        href={DISCORD_INVITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          marginTop: 'auto',
          padding: '10px 16px',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: '#5865F2',
          color: '#fff',
          fontSize: '0.85rem',
          fontWeight: 600,
          textDecoration: 'none',
          border: 'none',
          boxShadow: '0 2px 10px rgba(88, 101, 242, 0.35)',
          transition: 'background-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#4752C4';
          e.currentTarget.style.boxShadow = '0 4px 14px rgba(88, 101, 242, 0.45)';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#5865F2';
          e.currentTarget.style.boxShadow = '0 2px 10px rgba(88, 101, 242, 0.35)';
          e.currentTarget.style.transform = 'translateY(0)';
        }}
      >
        <DiscordIcon size={18} />
        Join Discord Server
      </a>
      <GitHubLine marginTop="0" />
    </div>
  );
}
