import type { CatchFlowState } from './useCatchFlow';

/** Asks whether logging a sub-area should log its parent area too. Internal to useCatchFlow. */
export function LogFullAreaModal({ s }: { s: CatchFlowState }) {
  const { handleCloseCatchModal, pendingRouteAction, resolvePendingRoute, setPendingRouteAction, setShowLogFullAreaModal, showCatchModal, showLogFullAreaModal } = s;
  return (
    <>
    {/* Log Full Area Confirmation Modal */}
    {showLogFullAreaModal && pendingRouteAction && (
      <div
        className="modal-overlay"
        style={{ zIndex: 210 }}
        onClick={() => {
          // User clicked outside - cancel the action
          // If it was a Pokemon catch, don't add it
          setShowLogFullAreaModal(false);
          setPendingRouteAction(null);
          if (showCatchModal) {
            handleCloseCatchModal();
          }
        }}
      >
        <div
          className="card"
          style={{
            width: '100%',
            maxWidth: '480px',
            padding: '24px',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <h2
            style={{
              marginTop: 0,
              marginBottom: '16px',
              color: 'var(--color-text-primary)',
            }}
          >
            Pinwheel Clause
          </h2>
          <p
            style={{
              color: 'var(--color-text-secondary)',
              marginBottom: '20px',
              lineHeight: '1.6',
            }}
          >
            This is a derived route. Do you want to log the full area ({pendingRouteAction.parentRoute})?
          </p>
          <p
            style={{
              color: 'var(--color-text-secondary)',
              marginBottom: '20px',
              fontSize: '0.9rem',
              lineHeight: '1.6',
            }}
          >
            <strong>Log Full Area:</strong> Both the derived route ({pendingRouteAction.route}) and the parent route ({pendingRouteAction.parentRoute}) will be added to your encountered routes.
            <br /><br />
            <strong>Log Derived Route Only:</strong> Only the derived route ({pendingRouteAction.route}) will be added.
          </p>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              marginTop: '24px',
            }}
          >
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => void resolvePendingRoute(false)}
              style={{ fontSize: '0.9rem', padding: '10px 20px' }}
            >
              Log Derived Route Only
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void resolvePendingRoute(true)}
              style={{ fontSize: '0.9rem', padding: '10px 20px' }}
            >
              Log Full Area
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
