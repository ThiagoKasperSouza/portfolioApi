import type { FastifyInstance } from 'fastify'
import { loginBodySchema } from '../schemas.js'

type LoginBody = { email: string; password: string }

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/admin/login', { schema: { body: loginBodySchema } }, async (request, reply) => {
    const { email, password } = request.body as LoginBody
    const admin = await app.services.admin.login(email, password)
    const token = await reply.jwtSign({ sub: admin.id, role: 'admin' })
    return { token, admin }
  })
}
