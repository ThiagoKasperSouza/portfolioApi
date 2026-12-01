export type Activity = { title: string; description: string }
export type Stat = { value: string; label: string }

export type AboutInput = {
  description: string
  trajectory: string[]
  skills: string[]
  activities: Activity[]
  stats: Stat[]
}

export type AboutRecord = AboutInput & {
  id: number
  portraitUrl: string | null
  portraitAlt: string | null
  updatedAt: Date
}

export type CategoryInput = { name: string; order?: number; active?: boolean }
export type CategoryRecord = {
  id: string
  name: string
  slug: string
  order: number
  active: boolean
}

export type Artifact = { name: string; url: string }

export type ProjectInput = {
  name: string
  categoryId: string
  tag: string
  description: string
  artifacts: Artifact[]
  year: string
  role: string
  repositoryUrl?: string | null
  order?: number
  published?: boolean
}

export type ProjectRecord = Omit<ProjectInput, 'artifacts'> & {
  id: string
  slug: string
  coverUrl: string | null
  artifacts: Artifact[]
  createdAt: Date
  updatedAt: Date
}

export type ProjectWithCategory = ProjectRecord & { category: CategoryRecord }

export type AdminRecord = { id: string; email: string; passwordHash: string }

export interface AboutRepository {
  get(): Promise<AboutRecord | null>
  upsert(input: AboutInput): Promise<AboutRecord>
  setPortrait(id: number, url: string, alt: string): Promise<AboutRecord>
}

export interface CategoryRepository {
  list(options?: { onlyActive?: boolean }): Promise<CategoryRecord[]>
  findById(id: string): Promise<CategoryRecord | null>
  findBySlug(slug: string): Promise<CategoryRecord | null>
  findByName(name: string): Promise<CategoryRecord | null>
  countProjects(id: string): Promise<number>
  create(input: CategoryInput & { slug: string }): Promise<CategoryRecord>
  update(id: string, input: Partial<CategoryInput> & { slug?: string }): Promise<CategoryRecord>
  delete(id: string): Promise<void>
}

export interface ProjectRepository {
  list(options?: { categoryId?: string; publishedOnly?: boolean }): Promise<ProjectWithCategory[]>
  findById(id: string): Promise<ProjectRecord | null>
  findBySlug(slug: string): Promise<ProjectWithCategory | null>
  slugExists(slug: string, excludeId?: string): Promise<boolean>
  create(input: ProjectInput & { slug: string }): Promise<ProjectRecord>
  update(id: string, input: Partial<ProjectInput>): Promise<ProjectRecord>
  setCover(id: string, url: string): Promise<ProjectRecord>
  reorder(ids: string[]): Promise<void>
  delete(id: string): Promise<void>
}

export interface AdminRepository {
  findByEmail(email: string): Promise<AdminRecord | null>
  create(email: string, passwordHash: string): Promise<AdminRecord>
}

export type UploadedFile = { filename: string; mimetype: string; buffer: Buffer }
export interface MediaService {
  upload(file: UploadedFile): Promise<{ url: string; key: string }>
}

export interface Services {
  media: MediaService
  about: {
    get(): Promise<AboutRecord>
    upsert(input: AboutInput): Promise<AboutRecord>
    setPortrait(file: UploadedFile): Promise<AboutRecord>
  }
  categories: {
    list(options?: { onlyActive?: boolean }): Promise<CategoryRecord[]>
    create(input: CategoryInput): Promise<CategoryRecord>
    update(id: string, input: Partial<CategoryInput>): Promise<CategoryRecord>
    remove(id: string): Promise<void>
  }
  projects: {
    list(options?: { category?: string; publishedOnly?: boolean }): Promise<ProjectWithCategory[]>
    getBySlug(slug: string): Promise<ProjectWithCategory>
    create(input: ProjectInput): Promise<ProjectRecord>
    update(id: string, input: Partial<ProjectInput>): Promise<ProjectRecord>
    remove(id: string): Promise<void>
    reorder(ids: string[]): Promise<void>
    setCover(id: string, file: UploadedFile): Promise<ProjectRecord>
  }
  admin: {
    ensureAdmin(): Promise<void>
    login(email: string, password: string): Promise<{ id: string; email: string }>
  }
}
