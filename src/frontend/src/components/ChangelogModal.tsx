import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { APP_VERSION, changelog, type ChangelogEntry } from '../data/changelog';
import { ChangeText } from './ChangeText';

const STORAGE_KEY = 'last_seen_version';
const OPEN_EVENT = 'nuzlify:open-changelog';

// '2026-11-09' -> 'Nov 9, 2026'. Built from the parts so the date
// isn't read as UTC midnight and shifted back a day in US timezones.
function formatReleaseDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** A major release (x.0.0) with highlights gets the big title box. */
export function isMajorRelease(entry: ChangelogEntry): boolean {
  return /^\d+\.0\.0$/.test(entry.version) && (entry.highlights?.length ?? 0) > 0;
}

// The in-game text box: version in pixel type, then the title types out once.
function ReleaseTitleBox({ entry }: { entry: ChangelogEntry }) {
  const major = entry.version.replace(/\.0$/, '');
  return (
    <div className="release-box" data-testid="release-title-box">
      <div className="release-box-version" aria-hidden>{major}</div>
      <p className="release-box-title" aria-label={entry.title}>
        <span className="release-box-typed" style={{ '--chars': entry.title.length } as CSSProperties} aria-hidden>
          {entry.title}
        </span>
        <span className="release-box-arrow" aria-hidden>▼</span>
      </p>
    </div>
  );
}

export function openChangelog() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function ChangelogModal() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(() => localStorage.getItem(STORAGE_KEY) !== APP_VERSION);

  useEffect(() => {
    const onOpen = () => setVisible(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, APP_VERSION);
    setVisible(false);
  };

  if (!visible) return null;

  // Show current version's entry first, then older ones
  const currentEntry = changelog.find((e) => e.version === APP_VERSION);
  const olderEntries = changelog.filter((e) => e.version !== APP_VERSION);

  return (
    <div className="modal-overlay" onClick={dismiss}>
      <div
        className="card thin-scroll"
        style={{ width: '100%', maxWidth: '500px', padding: '24px', maxHeight: '80vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0, marginBottom: '4px', color: 'var(--color-text-primary)' }}>
          What's New
        </h2>
        <p style={{ margin: '0 0 16px', fontSize: '0.8rem', color: 'var(--color-text-secondary, #888)' }}>
          v{APP_VERSION}
          {currentEntry && <> · {formatReleaseDate(currentEntry.date)}</>}
        </p>

        {currentEntry && isMajorRelease(currentEntry) && (
          <div style={{ marginBottom: '20px' }}>
            <ReleaseTitleBox entry={currentEntry} />
            <dl className="release-highlights">
              {currentEntry.highlights!.map((h) => (
                <div key={h.title}>
                  <dt>{h.title}</dt>
                  <dd>{h.body}</dd>
                </div>
              ))}
            </dl>
            <h3 style={{ margin: '18px 0 8px', fontSize: '0.85rem', color: 'var(--color-text-primary)' }}>
              Also in {currentEntry.version}
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.8rem', lineHeight: 1.6, color: 'var(--color-text-secondary, #888)' }}>
              {currentEntry.changes.map((c, i) => (
                <li key={i}><ChangeText text={c} /></li>
              ))}
            </ul>
          </div>
        )}

        {currentEntry && !isMajorRelease(currentEntry) && (
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem', color: 'var(--color-pokemon-primary)' }}>
              {currentEntry.title}
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.85rem', lineHeight: 1.7 }}>
              {currentEntry.changes.map((c, i) => (
                <li key={i} style={{ color: 'var(--color-text-primary)' }}><ChangeText text={c} /></li>
              ))}
            </ul>
          </div>
        )}

        {olderEntries.length > 0 && (
          <details style={{ marginBottom: '16px' }}>
            <summary style={{ cursor: 'pointer', fontSize: '0.8rem', color: 'var(--color-text-secondary, #888)', marginBottom: '8px' }}>
              Previous updates
            </summary>
            {olderEntries.map((entry) => (
              <div key={entry.version} style={{ marginTop: '12px' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: '0.85rem', color: 'var(--color-text-primary)' }}>
                  v{entry.version} — {entry.title}
                </h4>
                <div style={{ margin: '0 0 4px', fontSize: '0.75rem', color: 'var(--color-text-secondary, #888)' }}>
                  {formatReleaseDate(entry.date)}
                </div>
                <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.8rem', lineHeight: 1.6, color: 'var(--color-text-secondary, #888)' }}>
                  {entry.changes.map((c, i) => (
                    <li key={i}><ChangeText text={c} /></li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px' }}>
          <button
            className="btn btn-outline"
            onClick={() => { dismiss(); navigate('/info'); }}
            style={{ fontSize: '0.85rem', padding: '8px 24px' }}
          >
            Report Issue
          </button>
          <button
            className="btn btn-primary"
            onClick={dismiss}
            style={{ fontSize: '0.85rem', padding: '8px 24px' }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
