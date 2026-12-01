import type { Services } from './ports.js'
import { createPrismaClient, createPrismaRepositories } from './repositories/prisma.js'
import { createAboutService } from './services/about.service.js'
import { createAdminService } from './services/admin.service.js'
import { createCategoryService } from './services/category.service.js'
import { createMediaService } from './services/media.js'
import { createProjectService } from './services/project.service.js'

export function createContainer(): Services {
  const repositories = createPrismaRepositories(createPrismaClient())
  const media = createMediaService()

  return {
    media,
    about: createAboutService(repositories.about, media),
    categories: createCategoryService(repositories.categories),
    projects: createProjectService(repositories.projects, repositories.categories, media),
    admin: createAdminService(repositories.admin),
  }
}
