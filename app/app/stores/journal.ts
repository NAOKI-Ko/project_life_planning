import { defineStore } from 'pinia'
import type { JournalEntry, WeekReview } from '~/types'

export const useJournalStore = defineStore('journal', () => {
  const { $repo } = useNuxtApp()

  const journalMap = ref<Record<string, JournalEntry>>({})
  const weekReviewMap = ref<Record<string, WeekReview>>({})

  async function getEntry(date: string): Promise<JournalEntry | null> {
    if (journalMap.value[date]) return journalMap.value[date]
    const entry = await $repo.journal.get(date)
    if (entry) journalMap.value[date] = entry
    return entry
  }

  async function upsertEntry(entry: JournalEntry): Promise<JournalEntry> {
    const saved = await $repo.journal.upsert(entry)
    journalMap.value[saved.date] = saved
    return saved
  }

  async function loadRange(from: string, to: string) {
    const entries = await $repo.journal.listRange(from, to)
    for (const entry of entries) {
      journalMap.value[entry.date] = entry
    }
  }

  async function getWeekReview(weekStartDate: string): Promise<WeekReview | null> {
    if (weekReviewMap.value[weekStartDate]) {
      return weekReviewMap.value[weekStartDate]
    }
    const reviews = await $repo.weekReview.list()
    const found = reviews.find(review => review.weekStartDate === weekStartDate)
    if (found) weekReviewMap.value[weekStartDate] = found
    return found ?? null
  }

  async function upsertWeekReview(review: WeekReview): Promise<WeekReview> {
    const existing = await getWeekReview(review.weekStartDate)
    let saved: WeekReview
    if (existing) {
      saved = await $repo.weekReview.update(existing.id, review)
    } else {
      saved = await $repo.weekReview.create({
        weekStartDate: review.weekStartDate,
        check: review.check,
        act: review.act,
        saved: review.saved,
      })
    }
    weekReviewMap.value[saved.weekStartDate] = saved
    return saved
  }

  return {
    journalMap,
    weekReviewMap,
    getEntry,
    upsertEntry,
    loadRange,
    getWeekReview,
    upsertWeekReview,
  }
})
