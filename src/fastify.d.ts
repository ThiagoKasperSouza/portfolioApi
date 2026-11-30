import type { Services } from './ports.js'

declare module 'fastify' {
  interface FastifyInstance {
    services: Services
  }
  interface FastifyRequest {
    adminId?: string
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; role: 'admin' }
    user: { sub: string; role: 'admin' }
  }
}

export {}
