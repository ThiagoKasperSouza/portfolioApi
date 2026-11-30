import { config } from './config.js'
import { buildApp } from './app.js'
import { createContainer } from './container.js'

const container = createContainer()
const app = await buildApp(container, { logger: true })

await container.admin.ensureAdmin()
await app.listen({ host: config.host, port: config.port })
