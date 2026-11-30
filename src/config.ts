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

export const config = {
  host: str('HOST', '0.0.0.0'),
  port: int('PORT', 3000),
  nodeEnv: str('NODE_ENV', 'development'),
  databaseUrl: str('DATABASE_URL', 'postgresql://portfolio:portfolio@localhost:5432/portfolio?schema=public'),
  jwtSecret: str('JWT_SECRET', 'dev-only-secret-change-me'),
  adminEmail: str('ADMIN_EMAIL', 'admin@example.com'),
  adminPassword: str('ADMIN_PASSWORD', 'change-me'),
  mediaDriver: str('MEDIA_DRIVER', 'local') === 's3' ? 's3' as const : 'local' as const,
  uploadDir: str('UPLOAD_DIR', 'uploads'),
  publicBaseUrl: str('PUBLIC_BASE_URL', 'http://localhost:3000'),
  s3: {
    region: str('S3_REGION', 'us-east-1'),
    bucket: str('S3_BUCKET', ''),
    endpoint: process.env.S3_ENDPOINT,
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    publicBaseUrl: str('S3_PUBLIC_BASE_URL', ''),
  },
  corsOrigins: str('CORS_ORIGIN', 'http://localhost:5174').split(',').map((s) => s.trim()).filter(Boolean),
}
