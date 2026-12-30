import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AGENT,
  buildSkillsIndex,
  homeRoute,
  llmsTxt,
  markdownFile,
  routeMarkdown,
  searchEntry,
  skillFrontMatter,
  SKILLS_SCHEMA,
} from './prerender-agents.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const template = readFileSync(resolve(root, 'index.html'), 'utf8');

const guide = {
  path: '/guides/emerald',
  title: 'Pokemon Emerald Nuzlocke Guide | Nuzlify',
  description: 'Gym leaders &amp; level caps.',
  canonical: 'https://nuzlify.com/guides/emerald',
  staticContent: '<h1>Emerald Nuzlocke Guide</h1><p>Every <a href="/gyms">gym</a> leader.</p><ul><li>Roxanne</li></ul>',
};

describe('routeMarkdown', () => {
  it('writes front matter with the agent block, then the page as Markdown', () => {
    const md = routeMarkdown(guide);
    expect(md.startsWith('---\ntitle: "Pokemon Emerald Nuzlocke Guide | Nuzlify"\n')).toBe(true);
    expect(md).toContain('description: "Gym leaders & level caps."');
    expect(md).toContain(`agent:\n  instructions: ${JSON.stringify(AGENT.instructions)}\n  endpoint: "https://nuzlify.com/.well-known/search?q={query}"\n  method: "GET"\n`);
    expect(md).toContain('# Emerald Nuzlocke Guide');
    expect(md).toContain('[gym](https://nuzlify.com/gyms)');
    expect(md).toContain('- Roxanne');
  });

  it('leaves out decorative images but keeps described ones', () => {
    const md = routeMarkdown({ ...guide, staticContent: '<p><img src="/a.webp" alt=""/>Shinx</p><p><img src="/b.webp" alt="Mudkip sprite"/></p>' });
    expect(md).not.toContain('a.webp');
    expect(md).toContain('Shinx');
    expect(md).toContain('![Mudkip sprite](https://nuzlify.com/b.webp)');
  });
});

describe('searchEntry', () => {
  it('keeps plain text only', () => {
    expect(searchEntry(guide)).toEqual({
      url: 'https://nuzlify.com/guides/emerald',
      title: 'Pokemon Emerald Nuzlocke Guide | Nuzlify',
      description: 'Gym leaders & level caps.',
      text: 'Emerald Nuzlocke Guide Every gym leader. Roxanne',
    });
  });
});

describe('markdownFile', () => {
  it('sits next to the prerendered index.html', () => {
    expect(markdownFile('/')).toBe('index.md');
    expect(markdownFile('/guides/emerald')).toBe('guides/emerald/index.md');
  });
});

describe('homeRoute', () => {
  it('reads the homepage content from index.html', () => {
    const home = homeRoute(template);
    expect(home.path).toBe('/');
    expect(home.title).toContain('Nuzlify');
    const md = routeMarkdown(home);
    expect(md).toContain('# Pokémon Nuzlocke Tracker');
    expect(md).toContain('## Supported Pokémon Games');
    expect(md).toContain('- **Route Maps**: Every route');
    expect(md).toContain('[Start a Run](https://nuzlify.com/login)');
  });
});

describe('index.html agent meta tags', () => {
  it('match the AGENT constants', () => {
    const meta = (name) => template.match(new RegExp(`<meta name="agent:${name}" content="([^"]*)"`))?.[1];
    expect(meta('endpoint')).toBe(AGENT.endpoint);
    expect(meta('method')).toBe(AGENT.method);
    expect(meta('instructions')).toBe(AGENT.instructions);
    expect(meta('documentation')).toBe(AGENT.documentation);
  });
});

describe('buildSkillsIndex', () => {
  it('indexes each SKILL.md with its front matter and a digest of its bytes', () => {
    const dist = mkdtempSync(join(tmpdir(), 'skills-'));
    const skill = '---\nname: nuzlify\ndescription: Look things up.\n---\n\n# Nuzlify\n';
    mkdirSync(join(dist, '.well-known', 'agent-skills', 'nuzlify'), { recursive: true });
    writeFileSync(join(dist, '.well-known', 'agent-skills', 'nuzlify', 'SKILL.md'), skill);
    expect(buildSkillsIndex(dist)).toEqual({
      $schema: SKILLS_SCHEMA,
      skills: [
        {
          name: 'nuzlify',
          type: 'skill-md',
          description: 'Look things up.',
          url: 'https://nuzlify.com/.well-known/agent-skills/nuzlify/SKILL.md',
          digest: `sha256:${createHash('sha256').update(skill).digest('hex')}`,
        },
      ],
    });
  });

  it('reads the real skill’s front matter', () => {
    const real = readFileSync(resolve(root, 'public/.well-known/agent-skills/nuzlify/SKILL.md'), 'utf8');
    const { name, description } = skillFrontMatter(real);
    expect(name).toBe('nuzlify');
    expect(description.length).toBeGreaterThan(20);
    expect(description.length).toBeLessThanOrEqual(1024);
  });
});

describe('llmsTxt', () => {
  it('lists the guides', () => {
    const txt = llmsTxt([homeRoute(template), guide]);
    expect(txt.startsWith('# Nuzlify\n')).toBe(true);
    expect(txt).toContain('## Nuzlocke guides\n\n- [Pokemon Emerald Nuzlocke Guide | Nuzlify](https://nuzlify.com/guides/emerald): Gym leaders & level caps.');
    expect(txt).not.toContain('## Guaranteed and key encounters');
  });

  it('lists a guide’s encounter sections', () => {
    const section = { title: 'Pokemon Emerald Guaranteed Encounters', url: 'https://nuzlify.com/guides/emerald#guaranteed-encounters', description: 'No setup: Tentacool.', text: '' };
    const txt = llmsTxt([{ ...guide, sections: [section] }]);
    expect(txt).toContain('## Guaranteed and key encounters by game');
    expect(txt).toContain('- [Pokemon Emerald Guaranteed Encounters](https://nuzlify.com/guides/emerald#guaranteed-encounters): No setup: Tentacool.');
  });
});
