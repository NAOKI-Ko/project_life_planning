const ASU_KEYS = [
  'asu:session',
  'asu:tasks',
  'asu:goals',
  'asu:skills',
  'asu:memos',
  'asu:journal',
  'asu:weekReview',
  'asu:members',
  'asu:lifeGoals',
  'asu:profile',
] as const

export async function resetLocalRepository(): Promise<void> {
  if (import.meta.server) return
  for (const key of ASU_KEYS) localStorage.removeItem(key)
}

