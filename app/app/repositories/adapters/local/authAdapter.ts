import type { AuthRepository } from '~/repositories/types'

const SESSION_KEY = 'asu:session'

export function createLocalAuthRepository(): AuthRepository {
  return {
    async login(email) {
      const session = { userId: `local-${email}` }
      if (!import.meta.server) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session))
      }
      return session
    },
    async register(email) {
      const session = { userId: `local-${email}` }
      if (!import.meta.server) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session))
      }
      return session
    },
    async logout() {
      if (!import.meta.server) {
        localStorage.removeItem(SESSION_KEY)
      }
    },
    async currentUser() {
      if (import.meta.server) return null
      try {
        const raw = localStorage.getItem(SESSION_KEY)
        return raw ? (JSON.parse(raw) as { userId: string }) : null
      } catch {
        return null
      }
    },
  }
}
