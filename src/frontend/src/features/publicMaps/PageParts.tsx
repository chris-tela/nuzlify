import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import './publicMaps.css';

/** The way up from a page (place page -> its map, map -> all maps), above the h1 where it's easy to find. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="btn btn-outline public-back" to={to}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </Link>
  );
}

/** Page frame while the snapshot loads or when it fails. */
export function MapsMessage({ children }: { children: string }) {
  return (
    <div className="public-maps">
      <PublicNav />
      <p className="route-map-message">{children}</p>
      <AppFooter />
    </div>
  );
}

/** Closing block on every public map page: the one sign-up link. */
export function TrackYourRun({ title }: { title?: string }) {
  return (
    <div className="public-maps-cta">
      <p>
        Playing {title ?? 'one of these games'}? Nuzlify keeps your run on {title ? 'this map' : 'its map'}: what you caught on each route and what you missed.
      </p>
      <Link className="btn btn-primary" to="/login">
        Track your run
      </Link>
    </div>
  );
}
