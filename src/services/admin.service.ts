import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { unauthorized } from '../errors.js'
import type { AdminRecord, AdminRepository } from '../ports.js'

export function createAdminService(repository: AdminRepository) {
  return {
    async ensureAdmin(): Promise<void> {
      const existing = await repository.findByEmail(config.adminEmail)
      if (existing) return
      const passwordHash = await bcrypt.hash(config.adminPassword, 10)
      await repository.create(config.adminEmail, passwordHash)
    },

    async login(email: string, password: string): Promise<{ id: string; email: string }> {
      const admin: AdminRecord | null = await repository.findByEmail(email)
      const valid = admin ? await bcrypt.compare(password, admin.passwordHash) : false
      if (!admin || !valid) throw unauthorized('E-mail ou senha inválidos.')

      return { id: admin.id, email: admin.email }
    },
  }
}
