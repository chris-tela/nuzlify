import type { SyntheticEvent } from 'react';
import { resolveTrainerSpriteFallbackUrl } from '@nuzlify/shared/utils/trainerSpriteFallback';

/**
 * `onError` handler for a plain trainer <img>: swap in the stand-in sprite
 * once, and hide the image only if that is missing too.
 */
export function handleTrainerSpriteError(event: SyntheticEvent<HTMLImageElement>): void {
  const img = event.currentTarget;
  const fallback = img.dataset.spriteFallbackTried ? null : resolveTrainerSpriteFallbackUrl(img.src);
  img.dataset.spriteFallbackTried = 'true';
  if (fallback && fallback !== img.src) {
    img.src = fallback;
    return;
  }
  img.style.display = 'none';
}

/**
 * Spread onto a Pokémon <img>: hides the browser's broken-image box for hack-only species with no
 * sprite, and shows the image again if the same element later gets one that loads.
 */
export const hideMissingSprite = {
  onError: (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.visibility = 'hidden'; },
  onLoad: (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.visibility = 'visible'; },
};
