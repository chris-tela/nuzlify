/** The privacy policy and support pages (text in data/legal.json). */
import { LegalHeading, LegalLayout } from '../components/LegalLayout';
import { DISCORD_INVITE_URL } from '../components/DiscordIcon';
import { GITHUB_REPO_URL } from '../components/GitHubIcon';
import legal from '../data/legal.json';

export const PrivacyPage = () => <LegalLayout text={legal.privacy} path="/privacy" />;

const linkStyle = { color: 'var(--color-pokemon-primary)' };

export const SupportPage = () => (
  <LegalLayout text={legal.support} path="/support">
    <LegalHeading>Contact us</LegalHeading>
    <ul style={{ paddingLeft: '20px' }}>
      {legal.supportEmail && (
        <li>Email: <a href={`mailto:${legal.supportEmail}`} style={linkStyle}>{legal.supportEmail}</a></li>
      )}
      <li><a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" style={linkStyle}>Discord server</a></li>
      <li>
        <a href={`${GITHUB_REPO_URL}/issues`} target="_blank" rel="noopener noreferrer" style={linkStyle}>GitHub issues</a>
        {' '}(public, so leave out personal details)
      </li>
    </ul>
  </LegalLayout>
);
