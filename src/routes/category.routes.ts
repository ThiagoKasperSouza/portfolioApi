import type { FastifyInstance } from 'fastify'
import { adminOnly } from '../plugins/auth.js'
import { categoryCreateSchema, categoryUpdateSchema, idParamsSchema } from '../schemas.js'
import type { CategoryInput } from '../ports.js'

export async function categoryRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/categories', async () => app.services.categories.list({ onlyActive: true }))

  app.get('/api/admin/categories', { preHandler: adminOnly }, async () =>
    app.services.categories.list(),
  )

  app.post(
    '/api/admin/categories',
    { preHandler: adminOnly, schema: { body: categoryCreateSchema } },
    async (request, reply) =>
      reply.code(201).send(await app.services.categories.create(request.body as CategoryInput)),
  )

  app.put(
    '/api/admin/categories/:id',
    { preHandler: adminOnly, schema: { params: idParamsSchema, body: categoryUpdateSchema } },
    async (request) => {
      const { id } = request.params as { id: string }
      return app.services.categories.update(id, request.body as Partial<CategoryInput>)
    },
  )

  app.delete(
    '/api/admin/categories/:id',
    { preHandler: adminOnly, schema: { params: idParamsSchema } },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await app.services.categories.remove(id)
      return reply.code(204).send()
    },
  )
}
