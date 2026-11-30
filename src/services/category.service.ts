import { badRequest, conflict, notFound } from '../errors.js'
import type { CategoryInput, CategoryRecord, CategoryRepository } from '../ports.js'

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function createCategoryService(repository: CategoryRepository) {
  return {
    list(options?: { onlyActive?: boolean }): Promise<CategoryRecord[]> {
      return repository.list(options)
    },

    async create(input: CategoryInput): Promise<CategoryRecord> {
      const name = input.name.trim()
      if (!name) throw badRequest('O nome da categoria não pode ser vazio.')

      if (await repository.findByName(name)) {
        throw conflict(`Já existe uma categoria chamada "${name}".`)
      }

      const slug = slugify(name)
      if (!slug) throw badRequest('O nome da categoria deve conter letras ou números.')

      return repository.create({ ...input, name, slug })
    },

    async update(id: string, input: Partial<CategoryInput>): Promise<CategoryRecord> {
      const current = await repository.findById(id)
      if (!current) throw notFound('Categoria não encontrada.')

      const changes: Partial<CategoryInput> = {}
      if (input.name !== undefined) {
        const name = input.name.trim()
        if (!name) throw badRequest('O nome da categoria não pode ser vazio.')
        const existing = await repository.findByName(name)
        if (existing && existing.id !== id) {
          throw conflict(`Já existe uma categoria chamada "${name}".`)
        }
        changes.name = name
      }
      if (input.order !== undefined) changes.order = input.order
      if (input.active !== undefined) changes.active = input.active
      // O slug permanece estável para não quebrar URLs e filtros já publicados.

      return repository.update(id, changes)
    },

    async remove(id: string): Promise<void> {
      const category = await repository.findById(id)
      if (!category) throw notFound('Categoria não encontrada.')

      const inUse = await repository.countProjects(id)
      if (inUse > 0) {
        throw conflict(
          `Categoria "${category.name}" está em uso por ${inUse} projeto(s). Reatribua ou remova esses projetos antes de excluí-la.`,
        )
      }

      await repository.delete(id)
    },
  }
}
