# SLY

SLY surveille vos sources (missions, stages, bourses…) et ne montre que les opportunités qui correspondent à vos mots-clés.

SPA React 19 + Vite + TypeScript strict, Tailwind CSS v4, Zustand et Zod.

## Démarrer

Node.js 24 ou plus récent.

```bash
npm install
npm --prefix server install
npm run dev:all   # frontend sur http://localhost:5173, backend sur http://localhost:3001
```

Pour essayer l'interface seule, `npm run dev` suffit : sans `VITE_API_URL`, l'application tourne en **mode démo** : un faux backend conserve ses données dans le `localStorage` (clé `sly-demo`, à supprimer pour repartir de zéro). Trois scans successifs découvrent chacun une nouvelle offre ; les offres sont fictives et pointent vers `example.com`.

| Commande | Rôle |
| --- | --- |
| `npm run dev:all` | Frontend et backend ensemble (Linux, macOS) |
| `npm run dev` | Frontend seul |
| `npm test` | Tests (runner natif de Node) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Vérification des types, puis build dans `dist/` |
| `npm run preview` | Sert le build |

## Backend

Le dossier `server/` est un projet Node.js indépendant : Hono, SQLite natif (`node:sqlite`) et Zod. Il a ses propres commandes `dev`, `test`, `typecheck`, `build` et `start`, à lancer avec `npm --prefix server run …`.

- **Données** : `server/data/sly.db`, créée au premier lancement avec trois catégories de départ (Missions Remote, Stages Backend, Bourses). Supprimez les fichiers `sly.db*` pour repartir de zéro.
- **Scan** : tous les jours à 08:00, heure locale, tant que le serveur tourne. Un scan manqué est rattrapé au démarrage. Le bouton « Actualiser maintenant » est limité à 5 scans par 10 minutes.
- **Collecte** : flux RSS et Atom, API JSON au format de Remotive, offres schema.org `JobPosting` des pages HTML, sinon liens titrés de la page. Le JavaScript des pages n'est pas exécuté : préférez un flux RSS. Certains sites refusent les robots (Welcome to the Jungle et Devpost répondent 403) ou dépassent la limite de 2 Mo (API d'Arbeitnow) ; les échecs sont affichés dans la console du serveur et conservés dans la table `scan_runs`.
- **Tri** : une offre est gardée si elle contient un mot-clé inclus, description comprise, et aucun mot-clé exclu dans son titre. Au plus 20 nouvelles offres par catégorie et par scan, les suivantes au scan d'après.
- **Score** : Gemini (`gemini-3.5-flash-lite`), puis Groq (`openai/gpt-oss-120b`), puis un calcul local par mots-clés. Pour activer l'IA, copiez `server/.env.example` vers `server/.env` et renseignez une clé. Le texte des offres et vos mots-clés sont alors envoyés à ce fournisseur.

### Relier le frontend

`npm run dev:all` s'en charge. Sinon :

```bash
cp .env.example .env
```

La valeur est lue au build : relancez `npm run dev` ou `npm run build` après l'avoir changée. Le backend n'accepte que l'origine `http://localhost:5173` : `npm run preview`, sur un autre port, ne peut pas l'appeler.

### Endpoints

Corps et réponses en JSON. Les schémas de référence sont dans `src/schemas/sly.schema.ts` ; toute réponse non conforme est rejetée.

| Méthode | Chemin | Corps | Réponse |
| --- | --- | --- | --- |
| `GET` | `/categories` | – | `Category[]` |
| `POST` | `/categories` | `{ name }` | `Category` créée, listes vides |
| `PATCH` | `/categories/:id` | `{ sources?, includeKeywords?, excludeKeywords? }` | `Category` à jour |
| `DELETE` | `/categories/:id` | – | `204`, supprime aussi ses offres (pas encore utilisé par l'interface) |
| `GET` | `/opportunities` | – | `Opportunity[]` |
| `PATCH` | `/opportunities/:id` | `{ ignored }` | `Opportunity` à jour |
| `GET` | `/scans/latest` | – | `{ lastScanAt, nextScanAt }` |
| `POST` | `/scans` | – | `{ lastScanAt, nextScanAt, newOpportunities: Opportunity[] }` |
| `GET` | `/events` | – | Flux SSE, événement `opportunity` avec une `Opportunity` en JSON |

- Un `PATCH` de catégorie **remplace** entièrement chaque liste envoyée.
- Délai maximal : 10 s par requête, 60 s pour `POST /scans`.
- `ignored: true` ignore l'offre, `false` la rétablit.
- Erreurs : `{ "error": "…" }` avec 400 (requête invalide), 403 (origine refusée), 404, 409 (nom déjà pris), 422 (source refusée) ou 429 (trop de scans).
- Hors navigateur, ajoutez l'en-tête `Origin: http://localhost:5173` aux requêtes `POST`, `PATCH` et `DELETE` sans corps JSON.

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

Le frontend masque une offre si un mot-clé exclu figure dans son titre, ou si aucun mot-clé inclus n'y figure. La comparaison porte sur des mots entiers, sans tenir compte de la casse ni des accents.

## Sécurité

- **URLs** : seuls `http:` et `https:` passent, sans identifiants, à la saisie comme dans les réponses de l'API.
- **SSRF** : `server/src/security/url-guard.ts` refuse les adresses locales, privées et de métadonnées cloud après résolution DNS, à chaque redirection, et se connecte à l'adresse vérifiée (pas de contournement par DNS rebinding). Limites : 10 s et 2 Mo.
- **Pages hostiles** : l'analyse se fait dans un worker limité à 5 s et 256 Mo. `npm audit` signale des lenteurs connues dans les dépendances de `cheerio`, sans version corrigée compatible à ce jour ; cette limite les contient.
- **Accès** : l'API n'a pas d'authentification et n'écoute que sur `127.0.0.1`. Ne l'exposez pas telle quelle.
- **CSP** : définie dans `index.html`. En développement, Vite ajoute un nonce pour ses scripts et styles injectés ; le build garde la version stricte. `connect-src` n'autorise que la même origine, `http://localhost:*` et `https:`.
- **En-têtes** : `vite.config.ts` ne couvre que les serveurs dev et preview. En production, l'hébergeur doit envoyer `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` et `Referrer-Policy: strict-origin-when-cross-origin`.
- **Stockage** : `localStorage` ne contient que les préférences d'interface (`sly-ui`) et les données de démo. Aucun jeton ni clé API.
