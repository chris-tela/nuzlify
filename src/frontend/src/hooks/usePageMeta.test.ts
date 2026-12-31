import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { usePageMeta } from './usePageMeta';

function seedHomepageHead() {
  document.head.innerHTML = `
    <title>Nuzlocke Tracker</title>
    <meta name="description" content="homepage description" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="https://nuzlify.com/" />
    <meta property="og:title" content="Nuzlocke Tracker" />
    <meta property="og:description" content="homepage description" />
    <meta property="og:url" content="https://nuzlify.com" />
    <meta property="og:image" content="https://nuzlify.com/cover.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:title" content="Nuzlocke Tracker" />
    <meta name="twitter:description" content="homepage description" />
    <meta name="twitter:image" content="https://nuzlify.com/cover.png" />
    <script type="application/ld+json">{"@type":"WebApplication"}</script>
    <script type="application/ld+json">{"@type":"Organization"}</script>
  `;
}

describe('usePageMeta', () => {
  beforeEach(() => {
    seedHomepageHead();
    document.title = 'Nuzlocke Tracker';
  });

  afterEach(() => {
    document.head.innerHTML = '';
  });

  it('strips leftover homepage JSON-LD when jsonLd is omitted', async () => {
    renderHook(() =>
      usePageMeta({
        title: 'Page Not Found | Nuzlify',
        description: 'The page you are looking for does not exist.',
      }),
    );

    await waitFor(() => {
      expect(document.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(0);
    });
  });

  it('keeps data-page JSON-LD for the page showing and drops it for any other', async () => {
    const add = (page: string) => {
      const el = document.createElement('script');
      el.type = 'application/ld+json';
      el.setAttribute('data-page', page);
      document.head.appendChild(el);
    };
    add('https://nuzlify.com/guides/emerald');
    add('https://nuzlify.com/guides/platinum');
    const kept = () =>
      [...document.querySelectorAll('script[data-page]')].map((el) => el.getAttribute('data-page'));

    const { rerender } = renderHook(
      ({ canonical }) => usePageMeta({ title: 'T', description: 'D', canonical }),
      { initialProps: { canonical: 'https://nuzlify.com/guides/emerald' } },
    );
    await waitFor(() => expect(kept()).toEqual(['https://nuzlify.com/guides/emerald']));

    rerender({ canonical: 'https://nuzlify.com/guides/yellow' });
    await waitFor(() => expect(kept()).toEqual([]));
  });

  it('removes the canonical link when canonical is omitted', async () => {
    renderHook(() =>
      usePageMeta({
        title: 'Page Not Found | Nuzlify',
        description: 'The page you are looking for does not exist.',
      }),
    );

    await waitFor(() => {
      expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    });
  });

  it('copies ogImage onto twitter:image and drops the 1200x630 size tags', async () => {
    const ogImage = 'https://nuzlify.com/images/games/red.webp';
    renderHook(() =>
      usePageMeta({
        title: 'Pokemon Red & Blue Nuzlocke Guide | Nuzlify',
        description: 'Complete Nuzlocke guide for Pokemon Red and Blue.',
        canonical: 'https://nuzlify.com/guides/red-blue',
        ogImage,
      }),
    );

    await waitFor(() => {
      expect(document.querySelector('meta[name="twitter:image"]')?.getAttribute('content')).toBe(
        ogImage,
      );
      expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(
        ogImage,
      );
      expect(document.querySelector('meta[property="og:image:width"]')).toBeNull();
      expect(document.querySelector('meta[property="og:image:height"]')).toBeNull();
    });
  });

  it('sets robots to noindex when requested', async () => {
    renderHook(() =>
      usePageMeta({
        title: 'Page Not Found | Nuzlify',
        description: 'The page you are looking for does not exist.',
        noindex: true,
      }),
    );

    await waitFor(() => {
      expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    });
  });
});
