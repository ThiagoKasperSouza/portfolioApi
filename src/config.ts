import 'dotenv/config'

function str(name: string, fallback: string): string {
  return process.env[name] ?? fallback
}

function int(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

// O Vite e o wrapper Electron rodam em portas locais que variam; aceitar
// localhost/127.0.0.1 em qualquer porta evita depender de uma porta fixa.
const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

export const config = {
  host: str('HOST', '0.0.0.0'),
  port: int('PORT', 3000),
  nodeEnv: str('NODE_ENV', 'development'),
  databaseUrl: str('DATABASE_URL', 'postgresql://portfolio:portfolio@localhost:5432/portfolio?schema=public'),
  jwtSecret: str('JWT_SECRET', 'dev-only-secret-change-me'),
  adminEmail: str('ADMIN_EMAIL', 'admin@example.com'),
  adminPassword: str('ADMIN_PASSWORD', 'changeme'),
  uploadDir: str('UPLOAD_DIR', 'uploads'),
  publicBaseUrl: str('PUBLIC_BASE_URL', 'http://localhost:3000'),
  corsOrigins: [
    ...str('CORS_ORIGIN', 'http://localhost:5174')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    localOrigin,
  ],
}
