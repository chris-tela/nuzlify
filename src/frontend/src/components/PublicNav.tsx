import { Link } from 'react-router-dom';
import { Wordmark } from './Wordmark';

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
      <Link to="/">
        <Wordmark width={140} />
      </Link>
    </nav>
  );
}
