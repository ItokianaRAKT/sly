import type { Category, Opportunity } from '../schemas/sly.schema.ts'

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

export const seedCategories: Category[] = [
  {
    id: 'missions-remote',
    name: 'Missions Remote',
    sources: [
      { url: 'https://www.linkedin.com/jobs/search?keywords=backend+remote' },
      { url: 'https://www.welcometothejungle.com/fr/jobs?remote=fulltime' },
      { url: 'https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss' },
    ],
    includeKeywords: ['TypeScript', 'Node.js', 'PostgreSQL', 'GraphQL', 'Next.js'],
    excludeKeywords: ['Senior', 'Non rémunéré', 'Présentiel', 'Stage < 3 mois'],
  },
  {
    id: 'stages-backend',
    name: 'Stages Backend',
    sources: [
      { url: 'https://www.welcometothejungle.com/fr/jobs?query=stage+backend' },
      { url: 'https://www.hellowork.com/fr-fr/stage.html' },
    ],
    includeKeywords: ['Node.js', 'Python', 'Go', 'API REST', 'SQL'],
    excludeKeywords: ['Non rémunéré', 'Alternance'],
  },
  {
    id: 'hackathons',
    name: 'Hackathons',
    sources: [
      { url: 'https://devpost.com/hackathons' },
      { url: 'https://mlh.io/seasons/2027/events' },
    ],
    includeKeywords: ['IA', 'Open data', 'Web', 'Climat'],
    excludeKeywords: ['Payant'],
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
    id: 'opp-climathon',
    categoryId: 'hackathons',
    title: 'Hackathon IA & Climat — 48 h pour la transition énergétique',
    organization: 'Collectif Horizon Vert',
    location: 'En ligne',
    publishedAt: hoursAgo(20),
    details: ['Équipes de 2 à 5', '10 000 € de dotation'],
    score: 86,
    reasons: [
      'Thématique IA et open data alignée avec vos critères',
      'Participation gratuite, entièrement à distance',
    ],
    warnings: ['Inscriptions closes dans 9 jours'],
    url: 'https://example.com/hackathons/ia-climat',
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
