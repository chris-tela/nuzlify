export function buildGuideBreadcrumb(gameTitle: string, guideSlug: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://nuzlify.com/',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Guides',
        item: 'https://nuzlify.com/guides',
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: gameTitle,
        item: `https://nuzlify.com/guides/${guideSlug}`,
      },
    ],
  };
}
