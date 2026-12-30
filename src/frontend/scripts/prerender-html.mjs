function replaceTag(html, regex, replacement) {
  return html.replace(regex, replacement);
}

export function applyRouteMeta(html, route) {
  html = replaceTag(html, /<title>[^<]*<\/title>/, `<title>${route.title}</title>`);

  html = replaceTag(
    html,
    /<meta name="description" content="[^"]*"/,
    `<meta name="description" content="${route.description}"`,
  );

  if (route.canonical) {
    html = replaceTag(
      html,
      /<link rel="canonical" href="[^"]*"/,
      `<link rel="canonical" href="${route.canonical}"`,
    );
    html = replaceTag(
      html,
      /<meta property="og:url" content="[^"]*"/,
      `<meta property="og:url" content="${route.canonical}"`,
    );
  } else {
    html = html.replace(/\s*<link rel="canonical" href="[^"]*"\s*\/?>/g, '');
    html = html.replace(/\s*<meta property="og:url" content="[^"]*"\s*\/?>/g, '');
  }

  if (route.noindex) {
    html = replaceTag(
      html,
      /<meta name="robots" content="[^"]*"/,
      `<meta name="robots" content="noindex"`,
    );
  }

  html = replaceTag(
    html,
    /<meta property="og:type" content="[^"]*"/,
    `<meta property="og:type" content="${route.ogType}"`,
  );

  html = replaceTag(
    html,
    /<meta property="og:title" content="[^"]*"/,
    `<meta property="og:title" content="${route.title}"`,
  );

  html = replaceTag(
    html,
    /<meta property="og:description" content="[^"]*"/,
    `<meta property="og:description" content="${route.description}"`,
  );

  if (route.ogImage) {
    html = replaceTag(
      html,
      /<meta property="og:image" content="[^"]*"/,
      `<meta property="og:image" content="${route.ogImage}"`,
    );
    html = replaceTag(
      html,
      /<meta name="twitter:image" content="[^"]*"/,
      `<meta name="twitter:image" content="${route.ogImage}"`,
    );
    html = html.replace(/\s*<meta property="og:image:width" content="[^"]*"\s*\/?>/g, '');
    html = html.replace(/\s*<meta property="og:image:height" content="[^"]*"\s*\/?>/g, '');
  }

  html = replaceTag(
    html,
    /<meta name="twitter:title" content="[^"]*"/,
    `<meta name="twitter:title" content="${route.title}"`,
  );

  html = replaceTag(
    html,
    /<meta name="twitter:description" content="[^"]*"/,
    `<meta name="twitter:description" content="${route.description}"`,
  );

  if (route.jsonLd) {
    const schemas = Array.isArray(route.jsonLd) ? route.jsonLd : [route.jsonLd];
    const block = (ld, attrs = '') =>
      `<script type="application/ld+json"${attrs}>\n    ${JSON.stringify(ld, null, 2).replace(/</g, '\\u003c').replace(/\n/g, '\n    ')}\n    </script>`;
    // extraJsonLd isn't in the page component. data-page tells usePageMeta to
    // keep it when it replaces the rest.
    const newBlocks = [
      ...schemas.map((ld) => block(ld)),
      ...(route.extraJsonLd ?? []).map((ld) => block(ld, ` data-page="${route.canonical}"`)),
    ]
      .join('\n\n    ');
    let replaced = false;
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, (match) => {
      if (!replaced) {
        replaced = true;
        return newBlocks;
      }
      return '';
    });
  } else {
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '');
  }

  if (route.staticContent) {
    html = replaceTag(
      html,
      /<div id="seo-fallback">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/,
      `<div id="seo-fallback"><div class="sf-wrap">${route.staticContent}\n      </div></div>`,
    );
  }

  return html;
}
