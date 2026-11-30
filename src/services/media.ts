import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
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

export function createLocalMediaService(): MediaService {
  return {
    async upload(file) {
      const extension = validate(file)
      const key = `${randomUUID()}.${extension}`
      await mkdir(config.uploadDir, { recursive: true })
      await writeFile(path.join(config.uploadDir, key), file.buffer)
      return { key, url: `${config.publicBaseUrl}/media/${key}` }
    },
  }
}

export function createS3MediaService(): MediaService {
  const client = new S3Client({
    region: config.s3.region,
    endpoint: config.s3.endpoint,
    credentials:
      config.s3.accessKeyId && config.s3.secretAccessKey
        ? { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey }
        : undefined,
  })

  return {
    async upload(file) {
      const extension = validate(file)
      const key = `media/${randomUUID()}.${extension}`
      await client.send(
        new PutObjectCommand({
          Bucket: config.s3.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        }),
      )
      const base =
        config.s3.publicBaseUrl ||
        (config.s3.endpoint
          ? `${config.s3.endpoint}/${config.s3.bucket}`
          : `https://${config.s3.bucket}.s3.${config.s3.region}.amazonaws.com`)
      return { key, url: `${base.replace(/\/$/, '')}/${key}` }
    },
  }
}

export function createMediaService(): MediaService {
  return config.mediaDriver === 's3' ? createS3MediaService() : createLocalMediaService()
}
