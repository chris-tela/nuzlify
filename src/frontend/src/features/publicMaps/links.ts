/** Sign-in link that brings the visitor back to the page they were on. */
export const signInHref = (from: string) => `/login?from=${encodeURIComponent(from)}`;

/** The same, opened on the create-account tab. */
export const registerHref = (from: string) => `/login?mode=register&from=${encodeURIComponent(from)}`;

/** The new-game form with this version already picked: where the maps' sign-up prompt sends people once signed in. */
export const newRunHref = (version: string) => `/game-files?game=${encodeURIComponent(version)}`;
