import { defineStore } from 'pinia'
import type { Memo } from '~/types'
import { todayStr } from '~/utils/date'

export const useMemosStore = defineStore('memos', () => {
  const { $repo } = useNuxtApp()

  const memos = ref<Memo[]>([])
  const searchQuery = ref('')
  const activeTag = ref<string | null>(null)
  const dateFilter = ref<string | null>(null)

  async function load() {
    memos.value = await $repo.memos.list()
  }

  const filteredMemos = computed(() => {
    return [...memos.value]
      .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1))
      .filter((memo) => {
        const query = searchQuery.value.trim().toLowerCase()
        if (query) {
          const matchesContent = memo.content.toLowerCase().includes(query)
          const matchesTag = memo.tags.some(tag => tag.toLowerCase().includes(query))
          if (!matchesContent && !matchesTag) return false
        }
        if (activeTag.value && !memo.tags.includes(activeTag.value)) return false
        if (dateFilter.value && memo.date !== dateFilter.value) return false
        return true
      })
  })

  const hasFilter = computed(
    () => Boolean(searchQuery.value || activeTag.value || dateFilter.value),
  )

  const allTags = computed(() => {
    const set = new Set<string>()
    memos.value.forEach(memo => memo.tags.forEach(tag => set.add(tag)))
    return [...set]
  })

  const memoDateSet = computed(() => new Set(memos.value.map(memo => memo.date)))

  async function addMemo(
    content: string,
    tags: string[],
    image?: string | null,
  ) {
    const now = new Date()
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const memo = await $repo.memos.create({
      content,
      tags,
      date: todayStr(),
      time,
      image: image ?? null,
    })
    memos.value.unshift(memo)
    return memo
  }

  async function updateMemo(id: string, patch: Partial<Memo>) {
    const updated = await $repo.memos.update(id, patch)
    const idx = memos.value.findIndex(memo => memo.id === id)
    if (idx !== -1) memos.value[idx] = updated
    return updated
  }

  async function removeMemo(id: string) {
    await $repo.memos.remove(id)
    memos.value = memos.value.filter(memo => memo.id !== id)
  }

  function clearFilter() {
    searchQuery.value = ''
    activeTag.value = null
    dateFilter.value = null
  }

  return {
    memos,
    searchQuery,
    activeTag,
    dateFilter,
    filteredMemos,
    hasFilter,
    allTags,
    memoDateSet,
    load,
    addMemo,
    updateMemo,
    removeMemo,
    clearFilter,
  }
})
