import type { FastifyInstance } from 'fastify'
import { badRequest } from '../errors.js'
import { adminOnly } from '../plugins/auth.js'
import {
  idParamsSchema,
  projectCreateSchema,
  projectListQuerySchema,
  projectUpdateSchema,
  reorderSchema,
  slugParamsSchema,
} from '../schemas.js'
import type { ProjectInput } from '../ports.js'

export async function projectRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/admin/uploads', { preHandler: adminOnly }, async (request) => {
    const file = await request.file()
    if (!file) throw badRequest('Envie um arquivo no campo "file".')
    const buffer = await file.toBuffer()
    const { url, key } = await app.services.media.upload({
      filename: file.filename,
      mimetype: file.mimetype,
      buffer,
    })
    return { name: file.filename, url, key }
  })

  app.get('/api/projects', { schema: { querystring: projectListQuerySchema } }, async (request) => {
    const { category } = request.query as { category?: string }
    return app.services.projects.list({ category, publishedOnly: true })
  })

  app.get('/api/projects/:slug', { schema: { params: slugParamsSchema } }, async (request) => {
    const { slug } = request.params as { slug: string }
    return app.services.projects.getBySlug(slug)
  })

  app.get('/api/admin/projects', { preHandler: adminOnly }, async () =>
    app.services.projects.list(),
  )

  app.post(
    '/api/admin/projects',
    { preHandler: adminOnly, schema: { body: projectCreateSchema } },
    async (request, reply) => {
      const project = await app.services.projects.create(request.body as ProjectInput)
      return reply.code(201).send(project)
    },
  )

  app.put(
    '/api/admin/projects/:id',
    { preHandler: adminOnly, schema: { params: idParamsSchema, body: projectUpdateSchema } },
    async (request) => {
      const { id } = request.params as { id: string }
      return app.services.projects.update(id, request.body as Partial<ProjectInput>)
    },
  )

  app.patch(
    '/api/admin/projects/reorder',
    { preHandler: adminOnly, schema: { body: reorderSchema } },
    async (request) => {
      const { ids } = request.body as { ids: string[] }
      await app.services.projects.reorder(ids)
      return { ok: true }
    },
  )

  app.delete(
    '/api/admin/projects/:id',
    { preHandler: adminOnly, schema: { params: idParamsSchema } },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await app.services.projects.remove(id)
      return reply.code(204).send()
    },
  )

  app.post('/api/admin/projects/:id/cover', { preHandler: adminOnly }, async (request) => {
    const { id } = request.params as { id: string }
    const file = await request.file()
    if (!file) throw badRequest('Envie uma imagem no campo "file".')
    const buffer = await file.toBuffer()
    return app.services.projects.setCover(id, { filename: file.filename, mimetype: file.mimetype, buffer })
  })
}
