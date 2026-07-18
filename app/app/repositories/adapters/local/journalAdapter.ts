import type { JournalRepository } from '~/repositories/types'
import type { JournalEntry } from '~/types'

const KEY = 'asu:journal'

function load(): Record<string, JournalEntry> {
  if (import.meta.server) return {}
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, JournalEntry>
  } catch {
    return {}
  }
}

function save(data: Record<string, JournalEntry>): void {
  if (import.meta.server) return
  localStorage.setItem(KEY, JSON.stringify(data))
}

export function createLocalJournalRepository(): JournalRepository {
  return {
    async get(date) {
      return load()[date] ?? null
    },
    async upsert(entry) {
      const data = load()
      data[entry.date] = entry
      save(data)
      return entry
    },
    async listRange(from, to) {
      return Object.values(load()).filter(entry => entry.date >= from && entry.date <= to)
    },
  }
}
