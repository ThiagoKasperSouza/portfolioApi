import fastifyJwt from '@fastify/jwt'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { config } from '../config.js'
import { forbidden } from '../errors.js'

export async function registerAuth(app: FastifyInstance): Promise<void> {
  await app.register(fastifyJwt, { secret: config.jwtSecret })
  app.decorateRequest('adminId', undefined)
}

export async function adminOnly(request: FastifyRequest): Promise<void> {
  await request.jwtVerify()
  if (request.user.role !== 'admin') throw forbidden()
  request.adminId = request.user.sub
}
