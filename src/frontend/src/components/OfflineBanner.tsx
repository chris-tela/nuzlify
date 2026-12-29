/**
 * OfflineBanner
 * Shown only while offline. Syncing happens silently in the background once
 * connectivity returns; server-rejected ops are dropped by the sync engine.
 */
import { useOnlineStatus } from '@nuzlify/shared/hooks/useOnlineStatus';
import { useSyncStatus } from '@nuzlify/shared/hooks/useSyncStatus';

export const OfflineBanner = () => {
  const isOnline = useOnlineStatus();
  const { pending } = useSyncStatus();

  if (isOnline) return null;

  const text = pending > 0
    ? `📴 Offline — ${pending} change${pending === 1 ? '' : 's'} saved locally, will sync when you reconnect.`
    : '📴 Offline — showing your saved run.';

  return (
    <div role="status" aria-live="polite" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '6px 12px', fontSize: '0.75rem', fontWeight: 600,
      color: '#fff', backgroundColor: '#b45309', textAlign: 'center', lineHeight: 1.3,
    }}>
      <span>{text}</span>
    </div>
  );
};
