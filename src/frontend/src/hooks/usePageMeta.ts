import { useEffect } from 'react';

interface PageMeta {
  title: string;
  description: string;
  canonical?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogUrl?: string;
  ogImage?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  noindex?: boolean;
}

function setMetaTag(attr: string, key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

const JSON_LD_ID = 'page-jsonld';

/**
 * Drops the JSON-LD the static HTML came with, since the page sets its own.
 * Blocks marked data-page (scripts/prerender-html.mjs) only exist in the static
 * HTML, so they stay for as long as that page is showing.
 */
function stripStaticJsonLd(canonical?: string) {
  document.querySelectorAll('script[type="application/ld+json"]:not(#page-jsonld)').forEach(el => {
    const page = el.getAttribute('data-page');
    if (!page || page !== canonical) el.remove();
  });
}

function setJsonLd(data: Record<string, unknown> | Record<string, unknown>[]) {
  let el = document.getElementById(JSON_LD_ID) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = JSON_LD_ID;
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

function removeJsonLd() {
  document.getElementById(JSON_LD_ID)?.remove();
}

function removeOgImageSizes() {
  document.querySelector('meta[property="og:image:width"]')?.remove();
  document.querySelector('meta[property="og:image:height"]')?.remove();
}

const DEFAULTS = {
  title: 'Nuzlocke Tracker - Pokémon Nuzlocke Run Tracker | Nuzlify',
  description:
    'Nuzlocke tracker for Pokémon. Track encounters, manage your team, scout trainers, and import save files. Official games from Red and Blue through Brilliant Diamond and Shining Pearl, plus Unbound, Heart & Soul, Emerald Kaizo, Run & Bun, Renegade Platinum, Blaze Black 2 / Volt White 2 Redux, Odyssey, Radical Red, and Sacred Gold / Storm Silver.',
  canonical: 'https://nuzlify.com/',
  ogImage: 'https://nuzlify.com/cover.png',
};

export function usePageMeta(meta: PageMeta) {
  useEffect(() => {
    const prevTitle = document.title;
    const prevRobots =
      document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? 'index, follow';

    document.title = meta.title;

    setMetaTag('name', 'description', meta.description);

    if (meta.canonical) {
      setCanonical(meta.canonical);
    } else {
      document.querySelector('link[rel="canonical"]')?.remove();
    }

    setMetaTag('property', 'og:title', meta.ogTitle ?? meta.title);
    setMetaTag('property', 'og:description', meta.ogDescription ?? meta.description);
    if (meta.ogUrl || meta.canonical) {
      setMetaTag('property', 'og:url', meta.ogUrl ?? meta.canonical!);
    } else {
      document.querySelector('meta[property="og:url"]')?.remove();
    }

    if (meta.ogImage) {
      setMetaTag('property', 'og:image', meta.ogImage);
      setMetaTag('name', 'twitter:image', meta.ogImage);
      if (meta.ogImage !== DEFAULTS.ogImage) {
        removeOgImageSizes();
      }
    }

    setMetaTag('name', 'twitter:title', meta.twitterTitle ?? meta.title);
    setMetaTag('name', 'twitter:description', meta.twitterDescription ?? meta.description);

    if (meta.noindex) {
      setMetaTag('name', 'robots', 'noindex');
    }

    stripStaticJsonLd(meta.canonical);
    if (meta.jsonLd) setJsonLd(meta.jsonLd);
    else removeJsonLd();

    return () => {
      document.title = prevTitle;
      setMetaTag('name', 'description', DEFAULTS.description);
      setCanonical(DEFAULTS.canonical);
      setMetaTag('property', 'og:title', DEFAULTS.title);
      setMetaTag('property', 'og:description', DEFAULTS.description);
      setMetaTag('property', 'og:url', DEFAULTS.canonical);
      setMetaTag('property', 'og:image', DEFAULTS.ogImage);
      setMetaTag('property', 'og:image:width', '1200');
      setMetaTag('property', 'og:image:height', '630');
      setMetaTag('name', 'twitter:title', DEFAULTS.title);
      setMetaTag('name', 'twitter:description', DEFAULTS.description);
      setMetaTag('name', 'twitter:image', DEFAULTS.ogImage);
      setMetaTag('name', 'robots', prevRobots);
      removeJsonLd();
    };
  }, [
    meta.title,
    meta.description,
    meta.canonical,
    meta.ogTitle,
    meta.ogDescription,
    meta.ogUrl,
    meta.ogImage,
    meta.twitterTitle,
    meta.twitterDescription,
    meta.jsonLd,
    meta.noindex,
  ]);
}
