import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client.js'

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? 'postgresql://portfolio:portfolio@localhost:5432/portfolio?schema=public',
})
const prisma = new PrismaClient({ adapter })

const categories = ['Web', 'Mobile', 'Identidade']

for (const [index, name] of categories.entries()) {
  const slug = name.toLowerCase()
  await prisma.category.upsert({
    where: { slug },
    create: { name, slug, order: index },
    update: { name, order: index },
  })
}

await prisma.aboutInfo.upsert({
  where: { id: 1 },
  create: {
    id: 1,
    eyebrow: '01 — Apresentação',
    titleMain: 'Sobre',
    titleAccent: 'mim.',
    description:
      'Eu transformo ideias em interfaces intuitivas e funcionais. Trabalho com desenvolvimento de software em produtos de tecnologia e gosto de resolver problemas com poucas peças bem encaixadas.',
    trajectory: [
      'Comecei concluindo um técnico em Mecânica e há 3 anos trabalho com desenvolvimento de software. Hoje atuo no Frontend e Backend, cuidando do produto do primeiro rascunho até a entrega.',
      'Fora do trabalho, me interesso pela cultura maker e por como as pessoas usam ferramentas no dia a dia.',
    ],
    skills: ['React', 'Angular', 'Python', 'Node.js', 'Java', 'TypeScript', 'Docker', 'Metodologias Ágeis'],
    activities: [
      { title: 'Produto digital', description: 'definição de escopo, interface e entrega.' },
      { title: 'Sistemas visuais', description: 'componentes, padrões e documentação.' },
      { title: 'Prototipação', description: 'fluxos navegáveis para validar ideias.' },
    ],
    stats: [
      { value: '03', label: 'Anos de experiência' },
      { value: '+10', label: 'Projetos entregues' },
      { value: '06', label: 'Clientes / times' },
    ],
  },
  update: {},
})

console.log('Seed concluído: categorias e informações do Sobre prontas.')
await prisma.$disconnect()
