import { defineStore } from 'pinia'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import type { Goal, Milestone } from '~/types'

export type GoalWithProg = Goal & { calcedProg: number }

export const useGoalsStore = defineStore('goals', () => {
  const { $repo } = useNuxtApp()
  const tasksStore = useTasksStore()
  const ui = useUiStore()

  const goals = ref<Goal[]>([])

  async function load() {
    goals.value = await $repo.goals.list()
  }

  function calcProg(goal: Goal): number {
    const related = tasksStore.tasks.filter(task => task.goalId === goal.id)
    if (related.length > 0) {
      const done = related.filter(task => task.done).length
      return Math.round((done / related.length) * 100)
    }
    if (goal.milestones.length > 0) {
      const done = goal.milestones.filter(milestone => milestone.done).length
      return Math.round((done / goal.milestones.length) * 100)
    }
    return goal.prog
  }

  const goalsWithProg = computed<GoalWithProg[]>(() =>
    goals.value.map(goal => ({ ...goal, calcedProg: calcProg(goal) })),
  )

  const shortGoals = computed(() =>
    goalsWithProg.value
      .filter(goal => goal.type === 'short')
      .sort((a, b) => a.calcedProg >= 100 ? 1 : b.calcedProg >= 100 ? -1 : 0),
  )

  const longGoals = computed(() =>
    goalsWithProg.value
      .filter(goal => goal.type === 'long')
      .sort((a, b) => a.calcedProg >= 100 ? 1 : b.calcedProg >= 100 ? -1 : 0),
  )

  async function addGoal(input: Omit<Goal, 'id' | 'milestones' | 'prog'>) {
    const goal = await $repo.goals.create({
      ...input,
      prog: 0,
      milestones: [],
    })
    goals.value.push(goal)
    return goal
  }

  async function updateGoal(id: string, patch: Partial<Goal>) {
    const updated = await $repo.goals.update(id, patch)
    const idx = goals.value.findIndex(goal => goal.id === id)
    if (idx !== -1) goals.value[idx] = updated
    return updated
  }

  async function removeGoal(id: string) {
    const related = tasksStore.tasks.filter(task => task.goalId === id)
    for (const task of related) {
      await tasksStore.updateTask(task.id, { goalId: null, msId: null })
    }
    await $repo.goals.remove(id)
    goals.value = goals.value.filter(goal => goal.id !== id)
    ui.showToast('🗑️ 目標を削除しました')
  }

  async function updateTags(id: string, tags: string[]) {
    return updateGoal(id, { tags })
  }

  async function addMilestone(goalId: string, title: string) {
    const goal = goals.value.find(item => item.id === goalId)
    if (!goal) return
    const milestone: Milestone = {
      id: crypto.randomUUID(),
      title,
      done: false,
    }
    await updateGoal(goalId, { milestones: [...goal.milestones, milestone] })
  }

  async function updateMilestone(
    goalId: string,
    msId: string,
    patch: Partial<Milestone>,
  ) {
    const goal = goals.value.find(item => item.id === goalId)
    if (!goal) return
    const milestones = goal.milestones.map(milestone =>
      milestone.id === msId ? { ...milestone, ...patch } : milestone,
    )
    await updateGoal(goalId, { milestones })
  }

  async function removeMilestone(goalId: string, msId: string) {
    const goal = goals.value.find(item => item.id === goalId)
    if (!goal) return
    const related = tasksStore.tasks.filter(task => task.msId === msId)
    for (const task of related) {
      await tasksStore.updateTask(task.id, { msId: null })
    }
    await updateGoal(goalId, {
      milestones: goal.milestones.filter(milestone => milestone.id !== msId),
    })
  }

  async function addTaskToMilestone(goalId: string, msId: string, text: string) {
    await tasksStore.addTask({
      text,
      pri: 3,
      done: false,
      status: 'todo',
      routine: false,
      goalId,
      msId,
    })
  }

  return {
    goals,
    goalsWithProg,
    shortGoals,
    longGoals,
    load,
    calcProg,
    addGoal,
    updateGoal,
    removeGoal,
    updateTags,
    addMilestone,
    updateMilestone,
    removeMilestone,
    addTaskToMilestone,
  }
})
