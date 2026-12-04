import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import fastifyCors from '@fastify/cors'
import fastifyMultipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import Fastify, { type FastifyInstance } from 'fastify'
import { config } from './config.js'
import { createContainer } from './container.js'
import { errorHandler } from './errors.js'
import { registerAuth } from './plugins/auth.js'
import type { Services } from './ports.js'
import { aboutRoutes } from './routes/about.routes.js'
import { authRoutes } from './routes/auth.routes.js'
import { categoryRoutes } from './routes/category.routes.js'
import { projectRoutes } from './routes/project.routes.js'

type AppOptions = { logger?: boolean; serveUploads?: boolean }

export async function buildApp(
  container: Services = createContainer(),
  options: AppOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    // Por padrão o Fastify remove campos desconhecidos; preferimos rejeitá-los.
    ajv: { customOptions: { removeAdditional: false } },
  })

  app.decorate('services', container)
  app.setErrorHandler(errorHandler)

  app.get('/', async () => ({ status: 'ok', service: 'portfolio-api' }))
  app.get('/health', async () => ({ status: 'ok' }))

  await app.register(fastifyCors, {
    origin: config.corsOrigins,
    credentials: true,
    // O painel admin usa PUT/PATCH/DELETE; o padrão do plugin é só GET/HEAD/POST.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
  await app.register(fastifyMultipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } })
  await registerAuth(app)

  if (options.serveUploads !== false) {
    const root = resolve(config.uploadDir)
    mkdirSync(root, { recursive: true })
    await app.register(fastifyStatic, {
      root,
      prefix: '/media/',
      setHeaders(reply) {
        // Os arquivos têm nome imutável (UUID), então podem ser cacheados.
        reply.header('Cache-Control', 'public, max-age=31536000, immutable')
      },
    })
  }

  await app.register(authRoutes)
  await app.register(aboutRoutes)
  await app.register(categoryRoutes)
  await app.register(projectRoutes)

  return app
}
