import { defineStore } from 'pinia'
import { useSkillsStore } from '~/stores/skills'
import { todayStr } from '~/utils/date'
import type { Task } from '~/types'

export type FilterType = 'all' | 'todo' | 'in_progress' | 'high' | 'done'

export const useTasksStore = defineStore('tasks', () => {
  const { $repo } = useNuxtApp()
  const skillsStore = useSkillsStore()

  const tasks = ref<Task[]>([])
  const filter = ref<FilterType>('all')
  const search = ref('')
  const isLoading = ref(false)

  async function load() {
    isLoading.value = true
    try {
      tasks.value = await $repo.tasks.list()
    } finally {
      isLoading.value = false
    }
  }

  async function addTask(input: Omit<Task, 'id'>) {
    const created = await $repo.tasks.create(input)
    tasks.value = [...tasks.value, created]
    return created
  }

  async function updateTask(id: string, patch: Partial<Task>) {
    const updated = await $repo.tasks.update(id, patch)
    tasks.value = tasks.value.map(task => task.id === id ? updated : task)
    return updated
  }

  const searchedTasks = computed(() => {
    const q = search.value.trim().toLowerCase()
    if (!q) return tasks.value
    return tasks.value.filter(task => task.text.toLowerCase().includes(q))
  })

  const filteredTasks = computed(() => {
    return searchedTasks.value.filter((task) => {
      if (filter.value === 'todo') return !task.done && !task.deferred && task.status === 'todo'
      if (filter.value === 'in_progress') return !task.done && !task.deferred && task.status === 'in_progress'
      if (filter.value === 'high') return !task.done && !task.deferred && task.pri <= 2
      if (filter.value === 'done') return task.done
      return !task.done && !task.deferred
    })
  })

  const sortedTasks = computed(() => {
    return [...filteredTasks.value].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1
      if (Boolean(a.deadline) !== Boolean(b.deadline)) return a.deadline ? -1 : 1
      if (a.deadline && b.deadline) {
        const deadlineCompare = a.deadline.localeCompare(b.deadline)
        if (deadlineCompare !== 0) return deadlineCompare
      }
      return a.pri - b.pri
    })
  })

  const activeTasks = computed(() => {
    return sortedTasks.value.filter(task => !task.done && !task.deferred && Boolean(task.date ?? task.deadline))
  })

  const undatedTasks = computed(() => {
    return sortedTasks.value.filter(task => !task.done && !task.deferred && !task.date && !task.deadline)
  })

  const deferredTasks = computed(() => {
    return searchedTasks.value.filter(task => !task.done && Boolean(task.deferred))
  })

  const doneTasks = computed(() => {
    return searchedTasks.value.filter(task => task.done)
  })

  const counts = computed<Record<FilterType, number>>(() => {
    const base = searchedTasks.value
    return {
      all: base.filter(task => !task.done && !task.deferred).length,
      todo: base.filter(task => !task.done && !task.deferred && task.status === 'todo').length,
      in_progress: base.filter(task => !task.done && !task.deferred && task.status === 'in_progress').length,
      high: base.filter(task => !task.done && !task.deferred && task.pri <= 2).length,
      done: base.filter(task => task.done).length,
    }
  })

  async function completeTask(id: string) {
    const current = tasks.value.find(task => task.id === id)
    const updated = await updateTask(id, {
      done: true,
      status: 'done',
      completedDate: todayStr(),
    })
    if (!current?.done) await skillsStore.addXp(updated)
    return updated
  }

  async function setStatus(id: string, status: Task['status']) {
    const current = tasks.value.find(task => task.id === id)
    if (!current) return null
    if (status === 'done') return completeTask(id)
    return updateTask(id, {
      status,
      done: false,
      completedDate: undefined,
    })
  }

  async function resetRoutines() {
    const today = todayStr()
    const routineTasks = tasks.value.filter(
      task => task.routine && task.done && task.completedDate !== today,
    )
    const updatedTasks = await Promise.all(
      routineTasks.map(task =>
        $repo.tasks.update(task.id, {
          done: false,
          status: 'todo',
          completedDate: undefined,
        }),
      ),
    )
    tasks.value = tasks.value.map(task =>
      updatedTasks.find(updated => updated.id === task.id) ?? task,
    )
  }

  async function deleteTask(id: string) {
    await $repo.tasks.remove(id)
    tasks.value = tasks.value.filter(task => task.id !== id)
  }

  return {
    tasks,
    filter,
    search,
    isLoading,
    filteredTasks,
    sortedTasks,
    activeTasks,
    undatedTasks,
    deferredTasks,
    doneTasks,
    counts,
    load,
    addTask,
    updateTask,
    completeTask,
    setStatus,
    resetRoutines,
    deleteTask,
  }
})
