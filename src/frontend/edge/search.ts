/** One page in dist/agent/search-index.json (written by scripts/prerender-agents.mjs). */
export interface SearchEntry {
  url: string;
  title: string;
  description: string;
  text: string;
}

interface Prepared {
  entry: SearchEntry;
  title: string;
  description: string;
  text: string;
  titleTokens: Set<string>;
}

export interface SearchIndex {
  pages: Prepared[];
}

export interface SearchHit {
  entry: SearchEntry;
  score: number;
}

const STOPWORDS = new Set(
  'a an and are at be by can do does for from how i in is it me my of on or the to what where which who with you'.split(' '),
);

/** Lowercase, drop accents (Pokémon -> pokemon) and punctuation. */
export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function queryTerms(query: string): string[] {
  const words = normalize(query).split(' ').filter(Boolean);
  const kept = words.filter((w) => !STOPWORDS.has(w));
  return [...new Set(kept.length ? kept : words)];
}

export function prepareIndex(entries: SearchEntry[]): SearchIndex {
  return {
    pages: entries.map((entry) => {
      const title = ` ${normalize(entry.title)} `;
      return {
        entry,
        title,
        description: ` ${normalize(entry.description)} `,
        text: ` ${normalize(entry.text)} `,
        titleTokens: new Set(title.trim().split(' ')),
      };
    }),
  };
}

function countWord(haystack: string, term: string): number {
  let count = 0;
  let from = 0;
  const needle = ` ${term} `;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) return count;
    count++;
    from = at + needle.length - 1;
  }
}

/**
 * Rank pages for a query. Each term scores by where it appears (title, then
 * description, then body); pages must match every term to rank above pages
 * matching some, and the whole phrase in the title is a strong bonus.
 */
export function search(index: SearchIndex, query: string, limit = 10): SearchHit[] {
  const terms = queryTerms(query);
  if (!terms.length) return [];
  const phrase = ` ${terms.join(' ')} `;
  const hits: SearchHit[] = [];
  for (const page of index.pages) {
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      const inTitle = page.titleTokens.has(term);
      const inTitlePrefix = !inTitle && term.length >= 3 && page.title.includes(` ${term}`);
      const inDescription = countWord(page.description, term);
      const inText = Math.min(countWord(page.text, term), 5);
      const termScore = (inTitle ? 10 : inTitlePrefix ? 5 : 0) + Math.min(inDescription, 2) * 3 + inText;
      if (termScore > 0) matched++;
      score += termScore;
    }
    if (!matched) continue;
    if (terms.length > 1 && page.title.includes(phrase)) score += 15;
    score *= matched / terms.length;
    if (matched === terms.length) score += 20;
    // Shorter titles are more specific: "Route 3" over "Route 3 to Route 30".
    score -= page.title.length / 200;
    hits.push({ entry: page.entry, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

function snippet(entry: SearchEntry, terms: string[], width = 280): string {
  const text = entry.text;
  if (!text) return '';
  const lower = normalize(text);
  const at = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  // normalize() changes lengths a little (accents, "&"), so this is approximate.
  const start = Math.max(0, at - 80);
  const cut = text.slice(start, start + width).trim();
  return `${start > 0 ? '…' : ''}${cut}${start + width < text.length ? '…' : ''}`;
}

/** The Markdown body of a search response. It must start with the "# Search results for:" heading. */
export function renderResults(query: string, hits: SearchHit[]): string {
  const heading = `# Search results for: "${query.replace(/"/g, '\\"')}"`;
  if (!hits.length) {
    return `${heading}\n\nNo pages matched. Try fewer or different keywords, such as a game name, a route or a Pokémon.\n`;
  }
  const terms = queryTerms(query);
  const items = hits.map((h, i) => {
    const s = snippet(h.entry, terms);
    return [`## ${i + 1}. [${h.entry.title}](${h.entry.url})`, '', h.entry.description, ...(s ? ['', `> ${s}`] : [])].join('\n');
  });
  return `${heading}\n\n${hits.length} result${hits.length === 1 ? '' : 's'}. Request any result URL with \`Accept: text/markdown\` for the full page as Markdown.\n\n${items.join('\n\n')}\n`;
}

export function usageMarkdown(endpoint: string): string {
  return `# Search for Agents\n\nPass your query in the \`q\` parameter: \`GET ${endpoint}\`. Results are returned as Markdown.\n`;
}
