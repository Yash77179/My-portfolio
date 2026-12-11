import { projects } from '../../data/portfolioData'

const EXTRA = {
  Exanor: { slug: 'exanor', code: 'P01', kind: 'Commerce platform', tags: ['Web', 'Mobile'] },
  'Recipe Sharing Portal': { slug: 'recipe-portal', code: 'P02', kind: 'Community web app', tags: ['Web'] },
  CareerBridge: { slug: 'careerbridge', code: 'P04', kind: 'Placement platform', tags: ['Web'] },
  'Deadlock Detection Simulator': { slug: 'deadlock-simulator', code: 'P03', kind: 'Learning simulator', tags: ['Web'] },
}

// every project with what the pages need to list it; a new project works without an entry above
export const catalogue = projects.map((p, i) => ({
  project: p,
  slug: p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  code: `P0${i + 1}`,
  kind: 'Project',
  tags: ['Web'],
  ...EXTRA[p.title],
}))
