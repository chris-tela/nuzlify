import { createElement, Fragment, type ReactElement } from 'react';
import { useCatchFlowState } from '@nuzlify/shared/hooks/useCatchFlowState';
import { CatchModal } from './CatchModal';
import { LogFullAreaModal } from './LogFullAreaModal';

export interface CatchFlow {
  /** Open the Log Encounter form for a route (or derived route), optionally with a Pokemon picked. */
  openCatch: (routeSlug: string, pokemonName?: string) => void;
  markAsSeen: (routeSlug: string) => Promise<void>;
  /** Route name -> Pokemon caught there this session. */
  caughtThisSession: Record<string, string>;
  error: string | null;
  /** The last failed Mark as seen, shown next to that route's button. Cleared on the next attempt. */
  seenError: { route: string; message: string } | null;
  /** The catch form and the full-area question: render once. */
  modals: ReactElement;
}

export function useCatchFlow(gameFileId: number | null, gameName: string | null): CatchFlow {
  const s = useCatchFlowState(gameFileId, gameName);
  return {
    openCatch: s.handleOpenCatchModal,
    markAsSeen: s.handleMarkAsSeen,
    caughtThisSession: s.routeCaughtPokemon,
    error: s.error,
    seenError: s.seenError,
    modals: createElement(Fragment, null, createElement(CatchModal, { s }), createElement(LogFullAreaModal, { s })),
  };
}
