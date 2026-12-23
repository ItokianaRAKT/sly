# SLY

SLY watches your sources (freelance work, internships, scholarships…) and only shows the opportunities that match your keywords. The interface is in French.

![The Sly feed in demo mode: sources and keywords on the left, scored offers on the right](docs/screenshot.png)

SPA built with React 19, Vite, strict TypeScript, Tailwind CSS v4, Zustand and Zod.

## Part of the Hallownest Toolset

This project is part of a personal suite of focused developer and productivity tools inspired by characters from *Hollow Knight*:

- **[Sentinel](https://github.com/ItokianaRAKT/sentinel)** *(Hornet Sentinel)* — Semantic pre-commit guard and context recap CLI for Git repositories.
- **Sly** *(The Great Nailsage)* — Daily opportunity hunter and AI-filtered tracker for remote jobs, internships, and grants.
- **[Nailsmith](https://github.com/ItokianaRAKT/nailsmith)** *(The Nailsmith)* — Bilingual tailored resume builder that selects your best projects and exports crisp A4 PDFs.
- **[Cornifer](https://github.com/ItokianaRAKT/cornifer)** *(The Cartographer)* — Read-only codebase cartographer with orthogonal dependency graphs and synchronized file tree inspection.

## Getting started

Requires Node.js 24 or later.

```bash
npm install
npm --prefix server install
npm run dev:all   # frontend on http://localhost:5173, backend on http://localhost:3001
```

To try the interface alone, `npm run dev` is enough. Without `VITE_API_URL`, the app runs in **demo mode**: a fake backend keeps its data in `localStorage` (delete the `sly-demo` key to start over). Three successive scans each find one new offer; the offers are fictional and link to `example.com`.

| Command | Purpose |
| --- | --- |
| `npm run dev:all` | Frontend and backend together (Linux, macOS) |
| `npm run dev` | Frontend only |
| `npm test` | Tests (Node's built-in runner) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Type check, then build to `dist/` |
| `npm run preview` | Serve the build |

## Backend

The `server/` folder is a separate Node.js project using Hono, native SQLite (`node:sqlite`) and Zod. It has its own `dev`, `test`, `typecheck`, `build` and `start` commands, run with `npm --prefix server run …`.

- **Data**: `server/data/sly.db`, created on first launch with three starter categories (Missions Remote, Stages, Bourses). Delete the `sly.db*` files to start over.
- **Scan**: every day at 08:00 local time while the server is running. A missed scan is caught up at startup. The "Actualiser maintenant" (refresh now) button is limited to 5 scans per 10 minutes.
- **Collection**: RSS and Atom feeds, JSON APIs in Remotive's format, schema.org `JobPosting` data in HTML pages, or else the page's titled links. JavaScript on pages is not executed, so prefer an RSS feed. Some sites reject bots (Welcome to the Jungle and Devpost return 403) or exceed the 2 MB limit (Arbeitnow's API). Failures are printed in the server console and stored in the `scan_runs` table.
- **Filtering**: an offer is kept if it contains an included keyword, description included, and no excluded keyword in its title. At most 20 new offers are added per category and per scan; the rest follow in the next scan.
- **Scoring**: Gemini (`gemini-3.5-flash-lite`), then Groq (`openai/gpt-oss-120b`), then a local keyword-based score. To enable AI scoring, copy `server/.env.example` to `server/.env` and set a key. Offer texts and your keywords are then sent to that provider.

### Connecting the frontend

`npm run dev:all` takes care of it. Otherwise:

```bash
cp .env.example .env
```

The value is read at build time: rerun `npm run dev` or `npm run build` after changing it. The backend only accepts the `http://localhost:5173` origin, so `npm run preview`, which uses another port, cannot call it.

### Endpoints

Request and response bodies are JSON. The reference schemas are in `src/schemas/sly.schema.ts`; the frontend rejects any response that does not match them.

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| `GET` | `/categories` | – | `Category[]` |
| `POST` | `/categories` | `{ name }` | The created `Category`, with empty lists |
| `PATCH` | `/categories/:id` | `{ sources?, includeKeywords?, excludeKeywords? }` | The updated `Category` |
| `DELETE` | `/categories/:id` | – | `204`; also deletes its offers (not used by the interface yet) |
| `GET` | `/opportunities` | – | `Opportunity[]` |
| `PATCH` | `/opportunities/:id` | `{ ignored }` | The updated `Opportunity` |
| `GET` | `/scans/latest` | – | `{ lastScanAt, nextScanAt }` |
| `POST` | `/scans` | – | `{ lastScanAt, nextScanAt, newOpportunities: Opportunity[] }` |
| `GET` | `/events` | – | SSE stream of `opportunity` events, each holding an `Opportunity` as JSON |

- A category `PATCH` **replaces** each list it contains.
- Client timeouts: 10 s per request, 60 s for `POST /scans`.
- `ignored: true` ignores the offer, `false` restores it.
- Errors: `{ "error": "…" }` with 400 (invalid request), 403 (origin refused), 404, 409 (name already taken), 422 (source refused) or 429 (too many scans).
- Outside a browser, add the `Origin: http://localhost:5173` header to `POST`, `PATCH` and `DELETE` requests that have no JSON body.

```jsonc
// Category
{
  "id": "missions-remote",
  "name": "Missions Remote",
  "sources": [{ "url": "https://example.com/feed.rss" }],
  "includeKeywords": ["TypeScript"],
  "excludeKeywords": ["Présentiel"]
}

// Opportunity
{
  "id": "opp-1",
  "categoryId": "missions-remote",
  "title": "Backend Engineer",
  "organization": "Zephyr Technologies",
  "location": "Télétravail complet",
  "publishedAt": "2026-12-23T08:00:00Z", // ISO 8601 with time zone
  "details": ["Temps plein", "48-58 k€"],
  "score": 94,                           // integer from 0 to 100
  "reasons": ["Stack TypeScript"],
  "warnings": ["Astreintes"],
  "url": "https://example.com/offre",    // http(s) only
  "ignored": false
}
```

### Keyword filtering

The frontend hides an offer if its title contains an excluded keyword, or if included keywords are set and none appears anywhere in the offer. Keywords match whole words, ignoring case and accents.

## Security

- **URLs**: only `http:` and `https:` without credentials are accepted, both in user input and in API responses.
- **SSRF**: `server/src/security/url-guard.ts` refuses local, private and cloud metadata addresses after DNS resolution and on every redirect, then connects to the address it checked, which prevents DNS rebinding. Limits: 10 s and 2 MB.
- **Hostile pages**: parsing runs in a worker limited to 5 s and 256 MB. `npm audit` reports known slowdowns in `cheerio`'s dependencies, with no compatible fix so far; these limits contain them.
- **Access**: the API has no authentication and only listens on `127.0.0.1`. Do not expose it as is.
- **CSP**: defined in `index.html`. In development, Vite adds a nonce for the scripts and styles it injects; the build keeps the strict version. `connect-src` only allows the same origin, `http://localhost:*` and `https:`.
- **Headers**: `vite.config.ts` only covers the dev and preview servers. In production, the host must send `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Storage**: `localStorage` only holds interface preferences (`sly-ui`) and demo data. No tokens or API keys.
