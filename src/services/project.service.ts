import { badRequest, notFound } from '../errors.js'
import type {
  CategoryRepository,
  MediaService,
  ProjectInput,
  ProjectRecord,
  ProjectRepository,
  ProjectWithCategory,
  UploadedFile,
} from '../ports.js'
import { slugify } from './category.service.js'

export function createProjectService(
  repository: ProjectRepository,
  categories: CategoryRepository,
  media: MediaService,
) {
  async function uniqueSlug(name: string, excludeId?: string): Promise<string> {
    const base = slugify(name) || 'projeto'
    let candidate = base
    let suffix = 2
    while (await repository.slugExists(candidate, excludeId)) {
      candidate = `${base}-${suffix++}`
    }
    return candidate
  }

  async function assertCategory(categoryId: string) {
    const category = await categories.findById(categoryId)
    if (!category || !category.active) {
      throw badRequest('Categoria inexistente ou inativa. Escolha uma categoria válida.')
    }
  }

  return {
    async list(options?: { category?: string; publishedOnly?: boolean }): Promise<ProjectWithCategory[]> {
      let categoryId: string | undefined
      if (options?.category) {
        const category = await categories.findBySlug(options.category)
        if (!category) return []
        categoryId = category.id
      }
      return repository.list({ categoryId, publishedOnly: options?.publishedOnly })
    },

    async getBySlug(slug: string): Promise<ProjectWithCategory> {
      const project = await repository.findBySlug(slug)
      if (!project || !project.published) throw notFound('Projeto não encontrado.')
      return project
    },

    async create(input: ProjectInput): Promise<ProjectRecord> {
      await assertCategory(input.categoryId)
      return repository.create({ ...input, slug: await uniqueSlug(input.name) })
    },

    async update(id: string, input: Partial<ProjectInput>): Promise<ProjectRecord> {
      const current = await repository.findById(id)
      if (!current) throw notFound('Projeto não encontrado.')
      if (input.categoryId !== undefined) await assertCategory(input.categoryId)
      const update = { ...input }
      delete update.name // o slug é imutável após a publicação
      return repository.update(id, update)
    },

    async remove(id: string): Promise<void> {
      const current = await repository.findById(id)
      if (!current) throw notFound('Projeto não encontrado.')
      await repository.delete(id)
    },

    async reorder(ids: string[]): Promise<void> {
      if (ids.length === 0) throw badRequest('Informe ao menos um projeto para reordenar.')
      await repository.reorder(ids)
    },

    async setCover(id: string, file: UploadedFile): Promise<ProjectRecord> {
      const current = await repository.findById(id)
      if (!current) throw notFound('Projeto não encontrado.')
      const { url } = await media.upload(file)
      return repository.setCover(id, url)
    },
  }
}
