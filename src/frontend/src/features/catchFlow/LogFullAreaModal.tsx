import type { CatchFlowState } from '@nuzlify/shared/hooks/useCatchFlowState';
import { getErrorDetail } from '@nuzlify/shared/utils/errorHandler';

/** Asks whether logging a sub-area should log its parent area too. Internal to useCatchFlow. */
export function LogFullAreaModal({ s }: { s: CatchFlowState }) {
  const { handleCloseCatchModal, pendingRouteAction, setError, setSeenError, setPendingRouteAction, setRouteCaughtPokemon, setShowLogFullAreaModal, showCatchModal, showLogFullAreaModal, addRouteProgressMutation, addPokemonFromRouteMutation } = s;
  return (
    <>
    {/* Log Full Area Confirmation Modal */}
    {showLogFullAreaModal && pendingRouteAction && (
      <div
        className="modal-overlay"
        style={{ zIndex: 210 }}
        onClick={async () => {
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
              onClick={async () => {
                setShowLogFullAreaModal(false);
                const action = pendingRouteAction;
                setPendingRouteAction(null);
                
                try {
                  if (action.action === 'markAsSeen') {
                    await addRouteProgressMutation.mutateAsync({ route: action.route, includeParent: false });
                  } else if (action.action === 'submitCatch' && action.pokemonData) {
                    await addPokemonFromRouteMutation.mutateAsync({
                      routeName: action.pokemonData.routeName,
                      pokemon: action.pokemonData.pokemon,
                      allowOffRoute: action.pokemonData.allowOffRoute,
                      pokemonName: action.pokemonData.pokemonName,
                    });
                    
                    // Track which Pokemon was caught from this route
                    if (action.pokemonData.routeName) {
                      setRouteCaughtPokemon(prev => ({
                        ...prev,
                        [action.pokemonData!.routeName]: action.pokemonData!.pokemonName,
                      }));
                    }
                    
                    // Then log only the derived route
                    await addRouteProgressMutation.mutateAsync({ route: action.route, includeParent: false });
                    handleCloseCatchModal();
                  }
                } catch (err) {
                  if (action.action === 'markAsSeen') {
                    setSeenError({ route: action.route, message: getErrorDetail(err) || 'Failed to confirm route' });
                  } else {
                    setError(getErrorDetail(err) || 'Failed to add Pokemon or update route progress');
                  }
                }
              }}
              style={{ fontSize: '0.9rem', padding: '10px 20px' }}
            >
              Log Derived Route Only
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                setShowLogFullAreaModal(false);
                const action = pendingRouteAction;
                setPendingRouteAction(null);
                
                try {
                  if (action.action === 'markAsSeen') {
                    await addRouteProgressMutation.mutateAsync({ route: action.route, includeParent: true });
                  } else if (action.action === 'submitCatch' && action.pokemonData) {
                    await addPokemonFromRouteMutation.mutateAsync({
                      routeName: action.pokemonData.routeName,
                      pokemon: action.pokemonData.pokemon,
                      allowOffRoute: action.pokemonData.allowOffRoute,
                      pokemonName: action.pokemonData.pokemonName,
                    });
                    
                    // Track which Pokemon was caught from this route
                    if (action.pokemonData.routeName) {
                      setRouteCaughtPokemon(prev => ({
                        ...prev,
                        [action.pokemonData!.routeName]: action.pokemonData!.pokemonName,
                      }));
                    }
                    
                    // Then log full area (both routes)
                    await addRouteProgressMutation.mutateAsync({ route: action.route, includeParent: true });
                    handleCloseCatchModal();
                  }
                } catch (err) {
                  if (action.action === 'markAsSeen') {
                    setSeenError({ route: action.route, message: getErrorDetail(err) || 'Failed to confirm route' });
                  } else {
                    setError(getErrorDetail(err) || 'Failed to add Pokemon or update route progress');
                  }
                }
              }}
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
