import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config.js'
import { badRequest } from '../errors.js'
import type { MediaService, UploadedFile } from '../ports.js'

const MAX_BYTES = 5 * 1024 * 1024
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function validate(file: UploadedFile): string {
  const extension = EXTENSIONS[file.mimetype]
  if (!extension) throw badRequest('Formato não suportado. Use JPEG, PNG ou WebP.')
  if (file.buffer.byteLength > MAX_BYTES) throw badRequest('A imagem deve ter no máximo 5 MB.')
  return extension
}

/**
 * Servidor de arquivos da própria API: grava em UPLOAD_DIR e devolve a URL
 * pública servida por @fastify/static sob /media/.
 */
export function createMediaService(): MediaService {
  const root = path.resolve(config.uploadDir)
  const baseUrl = config.publicBaseUrl.replace(/\/$/, '')

  return {
    async upload(file) {
      const extension = validate(file)
      const key = `${randomUUID()}.${extension}`
      await mkdir(root, { recursive: true })
      await writeFile(path.join(root, key), file.buffer)
      return { key, url: `${baseUrl}/media/${key}` }
    },
  }
}
