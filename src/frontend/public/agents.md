# Nuzlify for agents

Nuzlify (https://nuzlify.com) is a free Pokémon Nuzlocke tracker with public Nuzlocke guides, a damage calculator and region maps listing every wild Pokémon by route. This page describes how automated agents can read and search the public site.

## Search

```
GET https://nuzlify.com/.well-known/search?q={query}
```

- `q`: keywords or a natural-language question, URL-encoded (for example `ralts emerald`, `heartgold gym leaders`, `emerald guaranteed encounters`, `where to catch eevee`).
- Response: `200` with `Content-Type: text/markdown`, starting with a `# Search results for: "<query>"` heading, followed by up to 10 results, each with its URL, description and an excerpt.
- Errors: `400` when `q` is missing, `503` with `Retry-After` when the index is temporarily unavailable.

## Pages as Markdown

Every public page (the homepage, guides, region maps, route pages, the FAQ and the damage calculator page) is served as Markdown when the request sends `Accept: text/markdown`. The response has `Content-Type: text/markdown`, an `x-markdown-tokens` estimate, and YAML front matter with the page title, description, canonical URL and an `agent:` block describing the search endpoint. Browsers keep getting HTML.

```
curl -H "Accept: text/markdown" https://nuzlify.com/guides/emerald
```

## Guaranteed and key encounters

Each guide has a `#guaranteed-encounters` section with two tables: Pokémon that need no setup, and Pokémon that become certain under the dupes clause after a listed set of catches. Most guides also have "Key encounters" tips naming what to catch before a fight. Both have their own search results (`<game> guaranteed encounters`, `<game> key encounters`), are summarised in `/llms.txt`, and are in the guide's JSON-LD as `FAQPage` and `ItemList`.

## MCP server

A read-only MCP server is available at `https://nuzlify.com/mcp` (Streamable HTTP, stateless, JSON responses, no authentication). Tools:

- `search_site` (`query`, optional `limit` up to 10): the same results as the search endpoint.
- `get_page` (`url`: a nuzlify.com URL or a path such as `/guides/emerald`): the page as Markdown.

Its server card is at `/.well-known/mcp/server-card.json`.

## In the browser (WebMCP)

When a browser supports WebMCP, every page registers the tools `search_nuzlify` (search the site) and `open_nuzlify_page` (navigate to a page on the site).

## Discovery

- `Link` headers on the homepage point to `/.well-known/api-catalog` (RFC 9727), this page and `/llms.txt`.
- `/.well-known/api-catalog` lists the search API (OpenAPI at `/.well-known/openapi.json`) and the MCP server.
- `/.well-known/ai-catalog.json` (Agentic Resource Discovery) lists the MCP server, the search API and the agent skill.
- `/.well-known/agent-skills/index.json` lists the `nuzlify` agent skill.
- `/llms.txt` lists the main pages, guides and maps.
- `/sitemap.xml` lists every public page.

## Limits

Signed-in features (run tracking, save import, team management) need an account and are not available to agents. The `/api` endpoints are internal to the app and are not a public API, so no OAuth metadata is published for them.
