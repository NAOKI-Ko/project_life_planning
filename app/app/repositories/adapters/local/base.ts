import type { CrudRepository } from '~/repositories/types'

const PREFIX = 'asu:'

export function createLocalCrudRepository<T extends { id: string }>(
  key: string,
): CrudRepository<T> {
  const storageKey = `${PREFIX}${key}`

  function load(): T[] {
    if (import.meta.server) return []
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '[]') as T[]
    } catch {
      return []
    }
  }

  function save(items: T[]): void {
    if (import.meta.server) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(items))
    } catch (e) {
      console.error(`[LocalStorage] Failed to save ${key}:`, e)
      throw e
    }
  }

  return {
    async list() {
      return load()
    },
    async get(id) {
      return load().find(item => item.id === id) ?? null
    },
    async create(input) {
      const items = load()
      const newItem = { ...input, id: crypto.randomUUID() } as T
      save([...items, newItem])
      return newItem
    },
    async update(id, patch) {
      const items = load()
      const index = items.findIndex(item => item.id === id)
      if (index === -1) throw new Error(`[LocalStorage] ${key}:${id} not found`)

      const current = items[index]
      if (!current) throw new Error(`[LocalStorage] ${key}:${id} not found`)

      const updated = { ...current, ...patch }
      items[index] = updated
      save(items)
      return updated
    },
    async remove(id) {
      save(load().filter(item => item.id !== id))
    },
  }
}
