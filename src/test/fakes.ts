import bcrypt from 'bcryptjs'
import type {
  AboutInput,
  AboutRecord,
  AboutRepository,
  AdminRecord,
  AdminRepository,
  CategoryInput,
  CategoryRecord,
  CategoryRepository,
  MediaService,
  ProjectInput,
  ProjectRecord,
  ProjectRepository,
  ProjectWithCategory,
  Services,
} from '../ports.js'
import { createAboutService } from '../services/about.service.js'
import { createAdminService } from '../services/admin.service.js'
import { createCategoryService } from '../services/category.service.js'
import { createProjectService } from '../services/project.service.js'

export function createTestServices() {
  let about: AboutRecord | null = {
    id: 1,
    eyebrow: '01 — Apresentação',
    titleMain: 'Sobre',
    titleAccent: 'mim.',
    description: 'Descrição de teste.',
    portraitUrl: null,
    portraitAlt: null,
    trajectory: [],
    skills: [],
    activities: [],
    stats: [],
    updatedAt: new Date(),
  }

  const categories: CategoryRecord[] = []
  const projects: ProjectRecord[] = []
  let categorySeq = 0
  let projectSeq = 0

  const aboutRepository: AboutRepository = {
    async get() { return about },
    async upsert(input: AboutInput) {
      about = { id: 1, ...input, portraitUrl: about?.portraitUrl ?? null, portraitAlt: null, updatedAt: new Date() }
      return about
    },
    async setPortrait(id, url, alt) {
      if (!about || about.id !== id) throw new Error('About não encontrado')
      about = { ...about, portraitUrl: url, portraitAlt: alt }
      return about
    },
  }

  const findCategory = (id: string) => categories.find((c) => c.id === id) ?? null

  const categoryRepository: CategoryRepository = {
    async list(options) {
      return categories
        .filter((c) => !options?.onlyActive || c.active)
        .sort((a, b) => a.order - b.order)
    },
    async findById(id) { return findCategory(id) },
    async findBySlug(slug) { return categories.find((c) => c.slug === slug) ?? null },
    async findByName(name) { return categories.find((c) => c.name === name) ?? null },
    async countProjects(id) { return projects.filter((p) => p.categoryId === id).length },
    async create(input: CategoryInput & { slug: string }) {
      const record: CategoryRecord = {
        id: `cat-${++categorySeq}`,
        name: input.name,
        slug: input.slug,
        order: input.order ?? 0,
        active: input.active ?? true,
      }
      categories.push(record)
      return record
    },
    async update(id, input) {
      const current = findCategory(id)
      if (!current) throw new Error('Categoria não encontrada')
      Object.assign(current, input)
      return current
    },
    async delete(id) {
      const index = categories.findIndex((c) => c.id === id)
      if (index >= 0) categories.splice(index, 1)
    },
  }

  const withCategory = (project: ProjectRecord): ProjectWithCategory => ({
    ...project,
    category: findCategory(project.categoryId) ?? {
      id: project.categoryId,
      name: 'Desconhecida',
      slug: 'desconhecida',
      order: 0,
      active: true,
    },
  })

  const projectRepository: ProjectRepository = {
    async list(options) {
      return projects
        .filter((p) => options?.publishedOnly === undefined || p.published === options.publishedOnly)
        .filter((p) => !options?.categoryId || p.categoryId === options.categoryId)
        .map(withCategory)
    },
    async findById(id) { return projects.find((p) => p.id === id) ?? null },
    async findBySlug(slug) {
      const project = projects.find((p) => p.slug === slug)
      return project ? withCategory(project) : null
    },
    async slugExists(slug, excludeId) {
      return projects.some((p) => p.slug === slug && p.id !== excludeId)
    },
    async create(input: ProjectInput & { slug: string }) {
      const record: ProjectRecord = {
        ...input,
        id: `proj-${++projectSeq}`,
        coverUrl: null,
        order: input.order ?? 0,
        published: input.published ?? false,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      projects.push(record)
      return record
    },
    async update(id, input) {
      const current = projects.find((p) => p.id === id)
      if (!current) throw new Error('Projeto não encontrado')
      Object.assign(current, input)
      return current
    },
    async setCover(id, url) {
      const current = projects.find((p) => p.id === id)
      if (!current) throw new Error('Projeto não encontrado')
      current.coverUrl = url
      return current
    },
    async reorder(ids) {
      ids.forEach((id, index) => {
        const current = projects.find((p) => p.id === id)
        if (current) current.order = index
      })
    },
    async delete(id) {
      const index = projects.findIndex((p) => p.id === id)
      if (index >= 0) projects.splice(index, 1)
    },
  }

  const adminRepository: AdminRepository = {
    async findByEmail(email) {
      return email === 'admin@example.com'
        ? { id: 'admin-1', email, passwordHash: bcrypt.hashSync('senha123', 4) }
        : null
    },
    async create(email, passwordHash): Promise<AdminRecord> {
      return { id: 'admin-1', email, passwordHash }
    },
  }

  const media: MediaService = {
    async upload(file) {
      return { key: `fake/${file.filename}`, url: `https://cdn.test/fake/${file.filename}` }
    },
  }

  const services: Services = {
    about: createAboutService(aboutRepository, media),
    categories: createCategoryService(categoryRepository),
    projects: createProjectService(projectRepository, categoryRepository, media),
    admin: createAdminService(adminRepository),
  }

  return { services, categoryRepository, projectRepository, categories, projects }
}
