import type { Category } from './schemas.ts'

// Same categories as the frontend demo (../../src/data/seed.ts). Offers are not seeded: the first scan finds real ones.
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
    sources: [{ url: 'https://devpost.com/hackathons' }, { url: 'https://mlh.io/seasons/2027/events' }],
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
