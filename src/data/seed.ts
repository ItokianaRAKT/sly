import type { Category, Opportunity } from '../schemas/sly.schema.ts'

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

export const seedCategories: Category[] = [
  {
    id: 'missions-remote',
    name: 'Missions Remote',
    sources: [
      { url: 'https://www.linkedin.com/jobs/search?keywords=backend+remote' },
      { url: 'https://remotive.com/api/remote-jobs?category=software-development' },
      { url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss' },
      { url: 'https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss' },
    ],
    includeKeywords: ['TypeScript', 'Node.js', 'PostgreSQL', 'GraphQL', 'Next.js'],
    excludeKeywords: ['Senior', 'Non rémunéré', 'Présentiel', 'Stage < 3 mois'],
  },
  {
    id: 'stages-backend',
    name: 'Stages Backend',
    sources: [
      { url: 'https://jobicy.com/feed/job_feed?job_types=internship' },
      { url: 'https://www.hellowork.com/fr-fr/stage.html' },
    ],
    includeKeywords: ['Node.js', 'Python', 'Go', 'API REST', 'SQL'],
    excludeKeywords: ['Non rémunéré', 'Alternance'],
  },
  {
    id: 'bourses',
    name: 'Bourses',
    sources: [
      { url: 'https://www.campusfrance.org/fr/bourses-etudiants-etrangers' },
      { url: 'https://erasmus-plus.ec.europa.eu/fr' },
    ],
    includeKeywords: ['Master', 'Informatique', 'Mobilité', 'Recherche'],
    excludeKeywords: ['Doctorat'],
  },
]

export const seedOpportunities = (): Opportunity[] => [
  {
    id: 'opp-zephyr',
    categoryId: 'missions-remote',
    title: 'Backend Engineer (Node.js & TypeScript) — Remote Europe',
    organization: 'Zephyr Technologies',
    location: 'Télétravail complet',
    publishedAt: hoursAgo(2),
    details: ['Temps plein', '48-58 k€'],
    score: 94,
    reasons: [
      'Maîtrise avancée de TypeScript, Node.js et architecture PostgreSQL',
      'Équipe 100 % remote asynchrone correspondant à vos critères',
      'Stack moderne avec GraphQL, Redis et Docker',
    ],
    warnings: ['Astreintes occasionnelles prévues un week-end par mois'],
    url: 'https://example.com/offres/zephyr-backend-engineer',
    ignored: false,
  },
  {
    id: 'opp-lumen',
    categoryId: 'stages-backend',
    title: 'Stage Développeur Backend Python / API REST (6 mois)',
    organization: 'Lumen Data',
    location: 'Lyon, hybride',
    publishedAt: hoursAgo(5),
    details: ['Stage 6 mois', '1 200 €/mois'],
    score: 89,
    reasons: [
      'Conception d’API REST en Python avec base SQL, au cœur de vos mots-clés',
      'Encadrement par deux développeurs et revue de code systématique',
    ],
    warnings: ['Deux jours par semaine sur site à Lyon', 'Convention de stage obligatoire'],
    url: 'https://example.com/offres/lumen-stage-backend',
    ignored: false,
  },
  {
    id: 'opp-bourse-num',
    categoryId: 'bourses',
    title: 'Bourse d’excellence Master Informatique 2027',
    organization: 'Fondation Numérique & Avenir',
    location: 'France',
    publishedAt: hoursAgo(44),
    details: ['Niveau Master', '8 000 €/an'],
    score: 81,
    reasons: [
      'Réservée aux étudiants en Master Informatique',
      'Cumulable avec une aide à la mobilité internationale',
    ],
    warnings: ['Dossier avec deux lettres de recommandation', 'Moyenne minimale de 14/20'],
    url: 'https://example.com/bourses/excellence-informatique',
    ignored: false,
  },
]

/** What successive demo scans discover, in order. */
export const demoFinds = (): Opportunity[] => [
  {
    id: 'opp-kalliste',
    categoryId: 'missions-remote',
    title: 'Développeur Backend TypeScript / PostgreSQL (Freelance)',
    organization: 'Kalliste Studio',
    location: 'Remote France / Europe',
    publishedAt: hoursAgo(0.2),
    details: ['Contrat 6 mois', 'TJM 450-520 €'],
    score: 91,
    reasons: [
      'Mission 100 % à distance avec autonomie totale sur la stack backend',
      'PostgreSQL (optimisation de requêtes complexes) et Node.js exigés',
    ],
    warnings: ['Démarrage immédiat requis sous 10 jours'],
    url: 'https://example.com/offres/kalliste-backend-freelance',
    ignored: false,
  },
  {
    id: 'opp-boreal',
    categoryId: 'stages-backend',
    title: 'Stage Ingénieur Backend Go / Node.js',
    organization: 'Boréal Systems',
    location: 'Télétravail partiel, Nantes',
    publishedAt: hoursAgo(1),
    details: ['Stage 5 mois', '1 350 €/mois'],
    score: 87,
    reasons: ['Go et Node.js sur des services à fort trafic', 'Possibilité d’embauche à l’issue du stage'],
    warnings: ['Anglais courant demandé'],
    url: 'https://example.com/offres/boreal-stage-go',
    ignored: false,
  },
  {
    id: 'opp-mobilite',
    categoryId: 'bourses',
    title: 'Aide à la mobilité internationale — semestre de recherche',
    organization: 'Réseau Universitaire Atlas',
    location: 'Europe',
    publishedAt: hoursAgo(1.5),
    details: ['Niveau Master', '700 €/mois'],
    score: 78,
    reasons: ['Finance un semestre de recherche à l’étranger', 'Ouverte aux filières informatiques'],
    warnings: ['Accord de l’établissement d’origine obligatoire'],
    url: 'https://example.com/bourses/mobilite-recherche',
    ignored: false,
  },
]
