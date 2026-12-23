# SLY

SLY surveille vos sources (missions, stages, hackathons, bourses…) et ne montre que les opportunités qui correspondent à vos mots-clés.

SPA React 19 + Vite + TypeScript strict, Tailwind CSS v4, Zustand et Zod.

## Démarrer

Node.js 24 ou plus récent.

```bash
npm install
npm run dev
```

Sans configuration, l'application tourne en **mode démo** : un faux backend conserve ses données dans le `localStorage` (clé `sly-demo`, à supprimer pour repartir de zéro). Quatre scans successifs découvrent chacun une nouvelle offre ; les offres sont fictives et pointent vers `example.com`.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm test` | Tests (runner natif de Node) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Vérification des types, puis build dans `dist/` |
| `npm run preview` | Sert le build |

## Relier le backend

```bash
cp .env.example .env   # puis renseigner VITE_API_URL
```

La valeur est lue au build : relancez `npm run dev` ou `npm run build` après l'avoir changée. Si le backend est sur une autre origine, il doit autoriser celle du frontend en CORS (`GET`, `POST`, `PATCH`, en-tête `Content-Type`).

### Endpoints attendus

Corps et réponses en JSON. Les schémas de référence sont dans `src/schemas/sly.schema.ts` ; toute réponse non conforme est rejetée.

| Méthode | Chemin | Corps | Réponse |
| --- | --- | --- | --- |
| `GET` | `/categories` | – | `Category[]` |
| `POST` | `/categories` | `{ name }` | `Category` créée, listes vides |
| `PATCH` | `/categories/:id` | `{ sources?, includeKeywords?, excludeKeywords? }` | `Category` à jour |
| `GET` | `/opportunities` | – | `Opportunity[]` |
| `PATCH` | `/opportunities/:id` | `{ ignored }` | `Opportunity` à jour |
| `GET` | `/scans/latest` | – | `{ lastScanAt, nextScanAt }` |
| `POST` | `/scans` | – | `{ lastScanAt, nextScanAt, newOpportunities: Opportunity[] }` |
| `GET` | `/events` | – | Flux SSE, événement `opportunity` avec une `Opportunity` en JSON |

- Un `PATCH` de catégorie **remplace** entièrement chaque liste envoyée.
- Délai maximal : 10 s par requête, 60 s pour `POST /scans`.
- Une erreur se signale par son code HTTP ; le corps est ignoré.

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
  "publishedAt": "2026-12-23T08:00:00Z", // ISO 8601 avec fuseau
  "details": ["Temps plein", "48-58 k€"],
  "score": 94,                           // entier de 0 à 100
  "reasons": ["Stack TypeScript"],
  "warnings": ["Astreintes"],
  "url": "https://example.com/offre",    // http(s) uniquement
  "ignored": false
}
```

### Filtrage par mots-clés

Le frontend masque une offre si un mot-clé exclu y figure (hors « Pourquoi ça match »), ou si aucun mot-clé inclus n'y figure. La comparaison porte sur des mots entiers, sans tenir compte de la casse ni des accents.

## Sécurité

- **URLs** : seuls `http:` et `https:` passent, sans identifiants, à la saisie comme dans les réponses de l'API.
- **SSRF** : la validation du navigateur ne protège pas le serveur. Le backend doit revalider chaque source et refuser les adresses IP privées, locales et de métadonnées cloud **après résolution DNS et à chaque redirection**.
- **CSP** : définie dans `index.html`. En développement, Vite ajoute un nonce pour ses scripts et styles injectés ; le build garde la version stricte. `connect-src` n'autorise que la même origine, `http://localhost:*` et `https:`.
- **En-têtes** : `vite.config.ts` ne couvre que les serveurs dev et preview. En production, l'hébergeur doit envoyer `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` et `Referrer-Policy: strict-origin-when-cross-origin`.
- **Stockage** : `localStorage` ne contient que les préférences d'interface (`sly-ui`) et les données de démo. Aucun jeton ni clé API.
