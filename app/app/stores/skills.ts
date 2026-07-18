import { defineStore } from 'pinia'
import { parseEffortMinutes } from '~/utils/effort'
import { todayStr } from '~/utils/date'
import type { Skill, Task } from '~/types'

function hasSharedTag(skillTags: string[], goalTags: string[]): boolean {
  const normalized = new Set(skillTags.map(tag => tag.trim()).filter(Boolean))
  return goalTags.some(tag => normalized.has(tag.trim()))
}

export const useSkillsStore = defineStore('skills', () => {
  const { $repo } = useNuxtApp()

  const skills = ref<Skill[]>([])
  const isLoading = ref(false)

  async function load() {
    isLoading.value = true
    try {
      skills.value = await $repo.skills.list()
    } finally {
      isLoading.value = false
    }
  }

  function calcLevel(xp: number) {
    return Math.floor(xp / 50) + 1
  }

  function calcLevelPct(xp: number) {
    return (xp % 50) * 2
  }

  async function createSkill(label: string, tags: string[]) {
    const skill = await $repo.skills.create({
      label,
      tags,
      xp: 0,
      log: [],
    })
    skills.value = [...skills.value, skill]
    return skill
  }

  async function removeSkill(id: string) {
    await $repo.skills.remove(id)
    skills.value = skills.value.filter(skill => skill.id !== id)
  }

  async function addXp(task: Task) {
    if (!task.goalId) return []
    if (skills.value.length === 0) await load()

    const goal = await $repo.goals.get(task.goalId)
    if (!goal || goal.tags.length === 0) return []

    const minutes = parseEffortMinutes(task.aiEffort)
    const xp = minutes
    const date = todayStr()
    const updatedSkills: Skill[] = []

    for (const skill of skills.value) {
      if (!hasSharedTag(skill.tags, goal.tags)) continue

      const updated = await $repo.skills.update(skill.id, {
        xp: skill.xp + xp,
        log: [
          ...skill.log,
          {
            date,
            minutes,
            taskText: task.text,
          },
        ],
      })
      skills.value = skills.value.map(item => item.id === updated.id ? updated : item)
      updatedSkills.push(updated)
    }

    return updatedSkills
  }

  return {
    skills,
    isLoading,
    load,
    addXp,
    createSkill,
    removeSkill,
    calcLevel,
    calcLevelPct,
  }
})
