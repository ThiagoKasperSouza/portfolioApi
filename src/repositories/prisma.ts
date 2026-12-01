import { PrismaPg } from '@prisma/adapter-pg'
import { Prisma, PrismaClient } from '../generated/prisma/client.js'
import { config } from '../config.js'
import type {
  AboutInput,
  AboutRecord,
  AboutRepository,
  Activity,
  Artifact,
  AdminRepository,
  CategoryInput,
  CategoryRecord,
  CategoryRepository,
  ProjectInput,
  ProjectRecord,
  ProjectRepository,
  ProjectWithCategory,
  Stat,
} from '../ports.js'

export function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: config.databaseUrl })
  return new PrismaClient({ adapter })
}

function categoryRecord(row: {
  id: string
  name: string
  slug: string
  order: number
  active: boolean
}): CategoryRecord {
  return { id: row.id, name: row.name, slug: row.slug, order: row.order, active: row.active }
}

function projectRecord(row: {
  id: string
  slug: string
  name: string
  categoryId: string
  tag: string
  description: string
  artifacts: unknown
  year: string
  role: string
  coverUrl: string | null
  repositoryUrl: string | null
  order: number
  published: boolean
  createdAt: Date
  updatedAt: Date
}): ProjectRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    categoryId: row.categoryId,
    tag: row.tag,
    description: row.description,
    artifacts: (row.artifacts as unknown as Artifact[]) ?? [],
    year: row.year,
    role: row.role,
    coverUrl: row.coverUrl,
    repositoryUrl: row.repositoryUrl,
    order: row.order,
    published: row.published,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function aboutRecord(row: {
  id: number
  description: string
  portraitUrl: string | null
  portraitAlt: string | null
  trajectory: string[]
  skills: string[]
  activities: unknown
  stats: unknown
  updatedAt: Date
}): AboutRecord {
  return {
    id: row.id,
    description: row.description,
    portraitUrl: row.portraitUrl,
    portraitAlt: row.portraitAlt,
    trajectory: row.trajectory,
    skills: row.skills,
    activities: row.activities as Activity[],
    stats: row.stats as Stat[],
    updatedAt: row.updatedAt,
  }
}

export function createPrismaRepositories(prisma: PrismaClient) {
  const about: AboutRepository = {
    async get() {
      const row = await prisma.aboutInfo.findUnique({ where: { id: 1 } })
      return row ? aboutRecord(row) : null
    },
    async upsert(input: AboutInput) {
      const row = await prisma.aboutInfo.upsert({
        where: { id: 1 },
        create: {
          id: 1,
          ...input,
          activities: input.activities as unknown as object[],
          stats: input.stats as unknown as object[],
        },
        update: {
          ...input,
          activities: input.activities as unknown as object[],
          stats: input.stats as unknown as object[],
        },
      })
      return aboutRecord(row)
    },
    async setPortrait(id, url, alt) {
      const row = await prisma.aboutInfo.update({ where: { id }, data: { portraitUrl: url, portraitAlt: alt } })
      return aboutRecord(row)
    },
  }

  const categories: CategoryRepository = {
    async list(options) {
      const rows = await prisma.category.findMany({
        where: options?.onlyActive ? { active: true } : undefined,
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      })
      return rows.map(categoryRecord)
    },
    async findById(id) {
      const row = await prisma.category.findUnique({ where: { id } })
      return row ? categoryRecord(row) : null
    },
    async findByName(name) {
      const row = await prisma.category.findUnique({ where: { name } })
      return row ? categoryRecord(row) : null
    },
    async findBySlug(slug) {
      const row = await prisma.category.findUnique({ where: { slug } })
      return row ? categoryRecord(row) : null
    },
    async countProjects(id) {
      return prisma.project.count({ where: { categoryId: id } })
    },
    async create(input: CategoryInput & { slug: string }) {
      const row = await prisma.category.create({
        data: { name: input.name, slug: input.slug, order: input.order ?? 0, active: input.active ?? true },
      })
      return categoryRecord(row)
    },
    async update(id, input) {
      const row = await prisma.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.order !== undefined ? { order: input.order } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        },
      })
      return categoryRecord(row)
    },
    async delete(id) {
      await prisma.category.delete({ where: { id } })
    },
  }

  const projects: ProjectRepository = {
    async list(options) {
      const rows = await prisma.project.findMany({
        where: {
          ...(options?.publishedOnly !== undefined ? { published: options.publishedOnly } : {}),
          ...(options?.categoryId ? { categoryId: options.categoryId } : {}),
        },
        include: { category: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      })
      return rows.map(
        (row): ProjectWithCategory => ({ ...projectRecord(row), category: categoryRecord(row.category) }),
      )
    },
    async findById(id) {
      const row = await prisma.project.findUnique({ where: { id } })
      return row ? projectRecord(row) : null
    },
    async findBySlug(slug) {
      const row = await prisma.project.findUnique({ where: { slug }, include: { category: true } })
      return row
        ? { ...projectRecord(row), category: categoryRecord(row.category) }
        : null
    },
    async slugExists(slug, excludeId) {
      const row = await prisma.project.findUnique({ where: { slug } })
      return Boolean(row && row.id !== excludeId)
    },
    async create(input: ProjectInput & { slug: string }) {
      const row = await prisma.project.create({
        data: {
          name: input.name,
          slug: input.slug,
          categoryId: input.categoryId,
          tag: input.tag,
          description: input.description,
          artifacts: input.artifacts as Prisma.InputJsonValue,
          year: input.year,
          role: input.role,
          order: input.order ?? 0,
          published: input.published ?? false,
          coverUrl: null,
          repositoryUrl: input.repositoryUrl ?? null,
        },
      })
      return projectRecord(row)
    },
    async update(id, input) {
      const data: Prisma.ProjectUncheckedUpdateInput = {}
      if (input.name !== undefined) data.name = input.name
      if (input.categoryId !== undefined) data.categoryId = input.categoryId
      if (input.tag !== undefined) data.tag = input.tag
      if (input.description !== undefined) data.description = input.description
      if (input.artifacts !== undefined) data.artifacts = input.artifacts as Prisma.InputJsonValue
      if (input.year !== undefined) data.year = input.year
      if (input.role !== undefined) data.role = input.role
      if (input.order !== undefined) data.order = input.order
      if (input.published !== undefined) data.published = input.published
      if (input.repositoryUrl !== undefined) data.repositoryUrl = input.repositoryUrl
      const row = await prisma.project.update({ where: { id }, data })
      return projectRecord(row)
    },
    async setCover(id, url) {
      const row = await prisma.project.update({ where: { id }, data: { coverUrl: url } })
      return projectRecord(row)
    },
    async reorder(ids) {
      await prisma.$transaction(
        ids.map((id, index) => prisma.project.update({ where: { id }, data: { order: index } })),
      )
    },
    async delete(id) {
      await prisma.project.delete({ where: { id } })
    },
  }

  const admin: AdminRepository = {
    async findByEmail(email) {
      const row = await prisma.adminUser.findUnique({ where: { email } })
      return row ? { id: row.id, email: row.email, passwordHash: row.passwordHash } : null
    },
    async create(email, passwordHash) {
      const row = await prisma.adminUser.create({ data: { email, passwordHash } })
      return { id: row.id, email: row.email, passwordHash: row.passwordHash }
    },
  }

  return { about, categories, projects, admin }
}
