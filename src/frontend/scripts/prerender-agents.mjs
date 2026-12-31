// Agent-facing copies of the prerendered pages, written next to them at build time:
//   <path>/index.md            served by middleware.ts when a request sends Accept: text/markdown
//   agent/search-index.json    what /.well-known/search (middleware.ts) searches
//   llms.txt                   a short map of the site for language models
//   .well-known/agent-skills/index.json   the skills index, with digests of the served SKILL.md files
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import { NodeHtmlMarkdown } from 'node-html-markdown';

export const SITE = 'https://nuzlify.com';

// Keep in step with the agent:* <meta> tags in index.html.
export const AGENT = {
  instructions:
    'Search this site with keywords or a natural-language question instead of crawling pages. Results come back as Markdown, and any page here is also available as Markdown by sending Accept: text/markdown.',
  endpoint: `${SITE}/.well-known/search?q={query}`,
  method: 'GET',
  documentation: `${SITE}/agents.md`,
};

const nhm = new NodeHtmlMarkdown({ bulletMarker: '-', maxConsecutiveNewlines: 2 });

/** HTML (or text with HTML entities) to Markdown. Decorative images (alt="") are left out. */
export function htmlToMarkdown(html) {
  return nhm.translate((html ?? '').replace(/<img\b[^>]*\salt=""[^>]*>/g, '')).trim();
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', eacute: 'é', middot: '·', times: '×' };

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** HTML to plain searchable text: tags dropped, entities decoded, whitespace collapsed. */
export function htmlToText(html) {
  return decodeEntities((html ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?)])/g, '$1')
    .trim();
}

function yamlString(value) {
  return JSON.stringify(value);
}

/** The page URL a route is served at. */
export function routeUrl(route) {
  return route.canonical ?? `${SITE}${route.path === '/' ? '/' : route.path}`;
}

/** Where a route's Markdown copy lives, relative to dist. Must match markdownPathFor in edge/negotiate.ts. */
export function markdownFile(routePath) {
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  return clean ? `${clean}/index.md` : 'index.md';
}

/** The Markdown copy of a prerendered route: front matter (with the agent: block), then the page content. */
export function routeMarkdown(route) {
  const title = htmlToText(route.title);
  const description = htmlToText(route.description);
  // Absolute links, so the Markdown still works once it leaves the site.
  const body = htmlToMarkdown((route.staticContent ?? '').replace(/(href|src)="\/(?!\/)/g, `$1="${SITE}/`));
  const frontMatter = [
    '---',
    `title: ${yamlString(title)}`,
    `description: ${yamlString(description)}`,
    `url: ${yamlString(routeUrl(route))}`,
    'agent:',
    `  instructions: ${yamlString(AGENT.instructions)}`,
    `  endpoint: ${yamlString(AGENT.endpoint)}`,
    `  method: ${yamlString(AGENT.method)}`,
    `  documentation: ${yamlString(AGENT.documentation)}`,
    '---',
  ].join('\n');
  return `${frontMatter}\n\n${body || `# ${title}\n\n${description}`}\n`;
}

// Long enough for the longest guide (Run & Bun, about 45k characters of text).
const MAX_TEXT = 80000;

/** One search-index entry per route. */
export function searchEntry(route) {
  return {
    url: routeUrl(route),
    title: htmlToText(route.title),
    description: htmlToText(route.description),
    text: htmlToText(route.staticContent).slice(0, MAX_TEXT),
  };
}

/** The parts of a guide that get their own search result (addGuideEncounters in prerender-guides.mjs). */
export function sectionEntries(route) {
  return route.sections ?? [];
}

/** The homepage, read from the built index.html (its content is the #seo-fallback block). */
export function homeRoute(template) {
  const pick = (re) => template.match(re)?.[1] ?? '';
  const fallback = pick(/<div id="seo-fallback">\s*<div class="sf-wrap">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/);
  return {
    path: '/',
    title: pick(/<title>([^<]*)<\/title>/),
    description: pick(/<meta name="description" content="([^"]*)"/),
    canonical: `${SITE}/`,
    // The feature list relies on CSS to set each <strong> label on its own line.
    staticContent: fallback.replace(/<span class="sf-brand">[\s\S]*?<\/span>/, '').replace(/<\/strong>/g, '</strong>: '),
  };
}

function section(heading, routes) {
  if (!routes.length) return '';
  const lines = routes.map((r) => {
    const e = searchEntry(r);
    return `- [${e.title}](${e.url}): ${e.description}`;
  });
  return `## ${heading}\n\n${lines.join('\n')}\n`;
}

function guideSections(guides) {
  const entries = guides.flatMap(sectionEntries);
  if (!entries.length) return '';
  const intro =
    'A guaranteed encounter is a Pokémon you are certain to get, either because nothing else can appear or because the dupes clause rules out everything else. Key encounters are the Pokémon to catch before a fight.';
  return `## Guaranteed and key encounters by game\n\n${intro}\n\n${entries.map((e) => `- [${e.title}](${e.url}): ${e.description}`).join('\n')}\n`;
}

/** llms.txt: what the site is, how agents should read it, and its main pages. */
export function llmsTxt(routes) {
  const byPath = (p) => routes.filter((r) => r.path === p);
  const guides = routes.filter((r) => r.path.startsWith('/guides/'));
  const maps = routes.filter((r) => /^\/maps\/[^/]+$/.test(r.path));
  return [
    '# Nuzlify',
    '',
    '> Nuzlify is a free Pokémon Nuzlocke tracker: route-by-route encounter logging, save file import, trainer scouting, a damage calculator, region maps with every wild Pokémon, and Nuzlocke guides with boss teams, guaranteed encounters and key encounters for 20+ official games and ROM hacks.',
    '',
    `Every page listed here is also served as Markdown when requested with \`Accept: text/markdown\`. To find something without crawling, use the search endpoint: \`GET ${AGENT.endpoint}\` (results in Markdown). A read-only MCP server with the same content is at \`${SITE}/mcp\` (Streamable HTTP, no auth). See ${AGENT.documentation} for details.`,
    '',
    section('Main pages', [...byPath('/'), ...byPath('/damage-calculator'), ...byPath('/guides'), ...byPath('/maps'), ...byPath('/faq'), ...byPath('/info')]),
    section('Nuzlocke guides', guides),
    guideSections(guides),
    section('Region maps', maps),
  ].join('\n');
}

export const SKILLS_SCHEMA = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';

/** name/description from a SKILL.md's front matter. */
export function skillFrontMatter(text) {
  const block = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const field = (key) => block.match(new RegExp(`^${key}:\\s*(.*)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
  return { name: field('name'), description: field('description') };
}

/**
 * The Agent Skills Discovery index (RFC v0.2.0) for <dist>/.well-known/agent-skills/<name>/SKILL.md.
 * Built from the files in dist so each digest matches the bytes actually served.
 */
export function buildSkillsIndex(distDir) {
  const dir = path.join(distDir, '.well-known', 'agent-skills');
  if (!fs.existsSync(dir)) return null;
  const skills = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'SKILL.md')))
    .map((d) => {
      const bytes = fs.readFileSync(path.join(dir, d.name, 'SKILL.md'));
      const { name, description } = skillFrontMatter(bytes.toString('utf8'));
      if (name !== d.name) throw new Error(`agent skill ${d.name}: front matter name is "${name}"`);
      return {
        name,
        type: 'skill-md',
        description,
        url: `${SITE}/.well-known/agent-skills/${d.name}/SKILL.md`,
        digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
      };
    });
  return { $schema: SKILLS_SCHEMA, skills };
}

/** Write the Markdown copies, the search index and llms.txt for every indexable route. */
export function writeAgentFiles(distDir, routes) {
  const indexable = routes.filter((r) => !r.noindex);
  for (const route of indexable) {
    const file = path.join(distDir, markdownFile(route.path));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, routeMarkdown(route));
  }
  fs.mkdirSync(path.join(distDir, 'agent'), { recursive: true });
  fs.writeFileSync(path.join(distDir, 'agent', 'search-index.json'), JSON.stringify(indexable.flatMap((r) => [searchEntry(r), ...sectionEntries(r)])));
  fs.writeFileSync(path.join(distDir, 'llms.txt'), llmsTxt(indexable));
  const skillsIndex = buildSkillsIndex(distDir);
  if (skillsIndex) {
    fs.writeFileSync(path.join(distDir, '.well-known', 'agent-skills', 'index.json'), JSON.stringify(skillsIndex, null, 2));
  }
  return indexable.length;
}
