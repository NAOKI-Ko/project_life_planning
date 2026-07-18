import { defineStore } from 'pinia'
import type { LifeGoal } from '~/types'

export const useLifeplanStore = defineStore('lifeplan', () => {
  const { $repo } = useNuxtApp()

  const lifeGoals = ref<LifeGoal[]>([])

  async function load() {
    lifeGoals.value = await $repo.lifeGoals.list()
  }

  async function addLifeGoal(input: Omit<LifeGoal, 'id'>): Promise<LifeGoal> {
    const goal = await $repo.lifeGoals.create(input)
    lifeGoals.value.push(goal)
    return goal
  }

  async function updateLifeGoal(
    id: string,
    patch: Partial<LifeGoal>,
  ): Promise<LifeGoal> {
    const updated = await $repo.lifeGoals.update(id, patch)
    const idx = lifeGoals.value.findIndex(goal => goal.id === id)
    if (idx !== -1) lifeGoals.value[idx] = updated
    return updated
  }

  async function removeLifeGoal(id: string) {
    await $repo.lifeGoals.remove(id)
    lifeGoals.value = lifeGoals.value.filter(goal => goal.id !== id)
  }

  async function toggleDone(id: string) {
    const goal = lifeGoals.value.find(item => item.id === id)
    if (!goal) return
    const nowYear = new Date().getFullYear()
    await updateLifeGoal(id, {
      done: !goal.done,
      doneYear: !goal.done ? nowYear : null,
    })
  }

  return {
    lifeGoals,
    load,
    addLifeGoal,
    updateLifeGoal,
    removeLifeGoal,
    toggleDone,
  }
})
