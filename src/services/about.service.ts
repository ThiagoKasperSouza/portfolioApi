import { notFound } from '../errors.js'
import type { AboutInput, AboutRepository, AboutRecord, MediaService, UploadedFile } from '../ports.js'

export function createAboutService(repository: AboutRepository, media: MediaService) {
  return {
    async get(): Promise<AboutRecord> {
      const record = await repository.get()
      if (!record) throw notFound('Informações do Sobre ainda não foram cadastradas.')
      return record
    },

    async upsert(input: AboutInput): Promise<AboutRecord> {
      return repository.upsert(input)
    },

    async setPortrait(file: UploadedFile): Promise<AboutRecord> {
      const current = await this.get()
      const { url } = await media.upload(file)
      return repository.setPortrait(current.id, url, file.filename)
    },
  }
}
