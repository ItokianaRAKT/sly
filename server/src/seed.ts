import type { Category } from './schemas.ts'

// Same categories as the frontend demo (../../src/data/seed.ts). Offers are not seeded: the first scan finds real ones.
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
