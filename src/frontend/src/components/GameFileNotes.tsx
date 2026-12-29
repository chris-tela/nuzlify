import { useCallback, useEffect, useRef, useState } from 'react';
import { useUpdateGameFile } from '@nuzlify/shared/hooks/useUpdateGameFile';
import { useKeyChange } from '@nuzlify/shared/hooks/useKeyChange';

const DEBOUNCE_MS = 600;
const NOTES_MAX_LENGTH = 4000;

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface GameFileNotesProps {
  gameFileId: number;
  notes?: string | null;
}

export const GameFileNotes = ({ gameFileId, notes }: GameFileNotesProps) => {
  const { mutateAsync } = useUpdateGameFile();
  const [value, setValue] = useState(notes ?? '');
  const [status, setStatus] = useState<SaveStatus>('idle');
  const lastSaved = useRef(notes ?? '');
  const valueRef = useRef(value);
  const gameFileIdRef = useRef(gameFileId);
  const mutateRef = useRef(mutateAsync);
  const chainRef = useRef(Promise.resolve());

  // Only reset when the run changes. Resetting on `notes` would clobber
  // in-progress typing when an earlier autosave writes back through context.
  if (useKeyChange(gameFileId)) {
    setValue(notes ?? '');
    setStatus('idle');
  }

  useEffect(() => {
    valueRef.current = value;
    gameFileIdRef.current = gameFileId;
    mutateRef.current = mutateAsync;
  });

  const persist = useCallback(async (id: number, next: string) => {
    if (next === lastSaved.current && id === gameFileIdRef.current) return;
    const showStatus = id === gameFileIdRef.current;
    if (showStatus) setStatus('saving');
    try {
      await mutateRef.current({ gameFileId: id, update: { notes: next } });
      if (id === gameFileIdRef.current) {
        lastSaved.current = next;
        setStatus('saved');
      }
    } catch {
      if (id === gameFileIdRef.current) {
        setStatus('error');
      }
    }
  }, []);

  const enqueueSave = useCallback((id: number, next: string) => {
    chainRef.current = chainRef.current
      .then(() => persist(id, next))
      .catch(() => undefined);
  }, [persist]);

  // Runs before the autosave effect below so a run switch isn't mistaken for an edit.
  useEffect(() => {
    lastSaved.current = notes ?? '';
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see the reset above: notes must not retrigger this
  }, [gameFileId]);

  useEffect(() => {
    if (value === lastSaved.current) return undefined;
    const handle = window.setTimeout(() => {
      enqueueSave(gameFileId, value);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [value, gameFileId, enqueueSave]);

  useEffect(() => {
    return () => {
      const pending = valueRef.current;
      if (pending !== lastSaved.current) {
        enqueueSave(gameFileId, pending);
      }
    };
  }, [gameFileId, enqueueSave]);

  const handleChange = (next: string) => {
    setValue(next);
    if (next !== lastSaved.current) setStatus('idle');
  };

  const statusLabel =
    status === 'saving' ? 'Saving…' :
    status === 'saved' ? 'Saved' :
    status === 'error' ? "Couldn't save" : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
      <label
        htmlFor="game-file-notes"
        style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}
      >
        Notes
      </label>
      <textarea
        id="game-file-notes"
        value={value}
        maxLength={NOTES_MAX_LENGTH}
        rows={3}
        placeholder="e.g. Dupes clause, set mode, shiny clause"
        onChange={(e) => handleChange(e.target.value)}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          resize: 'vertical',
          maxHeight: '160px',
          minHeight: '64px',
          padding: '8px 10px',
          borderRadius: '8px',
          border: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-bg-light)',
          color: 'var(--color-text-primary)',
          fontSize: '0.85rem',
          lineHeight: 1.4,
        }}
      />
      <div style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)', minHeight: '1em' }}>
        {statusLabel}
      </div>
    </div>
  );
};
