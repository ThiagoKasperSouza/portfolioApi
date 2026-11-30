import type { FastifyInstance } from 'fastify'
import { adminOnly } from '../plugins/auth.js'
import { badRequest } from '../errors.js'
import { aboutBodySchema } from '../schemas.js'
import type { AboutInput } from '../ports.js'

export async function aboutRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/about', async () => app.services.about.get())

  app.put(
    '/api/admin/about',
    { preHandler: adminOnly, schema: { body: aboutBodySchema } },
    async (request) => app.services.about.upsert(request.body as AboutInput),
  )

  app.post('/api/admin/about/portrait', { preHandler: adminOnly }, async (request) => {
    const file = await request.file()
    if (!file) throw badRequest('Envie uma imagem no campo "file".')
    const buffer = await file.toBuffer()
    return app.services.about.setPortrait({ filename: file.filename, mimetype: file.mimetype, buffer })
  })
}
