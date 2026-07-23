import type { ProfileRepository } from '~/repositories/types'
import type { Profile } from '~/types'

const KEY = 'asu:profile'

const DEFAULT_PROFILE: Profile = {
  birthDate: '',
  targetAge: 90,
  healthAge: 75,
  remindersEnabled: true,
  reminderTime: '08:00',
}

export function createLocalProfileRepository(): ProfileRepository {
  return {
    async get() {
      if (import.meta.server) return null
      try {
        const raw = localStorage.getItem(KEY)
        if (!raw) return null
        return { ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Partial<Profile>) }
      } catch {
        return null
      }
    },
    async update(patch) {
      const current = (await this.get()) ?? { ...DEFAULT_PROFILE }
      const updated = { ...current, ...patch }
      if (!import.meta.server) {
        localStorage.setItem(KEY, JSON.stringify(updated))
      }
      return updated
    },
  }
}
