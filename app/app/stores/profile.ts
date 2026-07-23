import { defineStore } from 'pinia'
import type { Member, Profile } from '~/types'

const DEFAULT_PROFILE: Profile = {
  birthDate: '',
  targetAge: 90,
  healthAge: 75,
  remindersEnabled: true,
  reminderTime: '08:00',
}

export const useProfileStore = defineStore('profile', () => {
  const { $repo } = useNuxtApp()

  const profile = ref<Profile>({ ...DEFAULT_PROFILE })
  const members = ref<Member[]>([])

  async function load() {
    const p = await $repo.profile.get()
    if (p) profile.value = p
    members.value = await $repo.members.list()
  }

  async function updateProfile(patch: Partial<Profile>) {
    const nextPatch = { ...patch }
    if (
      nextPatch.targetAge !== undefined &&
      profile.value.healthAge > nextPatch.targetAge
    ) {
      nextPatch.healthAge = nextPatch.targetAge
    }
    profile.value = await $repo.profile.update(nextPatch)
  }

  async function addMember(input: Omit<Member, 'id'>): Promise<Member> {
    const member = await $repo.members.create(input)
    members.value.push(member)
    return member
  }

  async function updateMember(
    id: string,
    patch: Partial<Member>,
  ): Promise<Member> {
    const updated = await $repo.members.update(id, patch)
    const idx = members.value.findIndex(member => member.id === id)
    if (idx !== -1) members.value[idx] = updated
    return updated
  }

  async function removeMember(id: string) {
    const member = members.value.find(item => item.id === id)
    if (member?.rel === 'self') return
    await $repo.members.remove(id)
    members.value = members.value.filter(item => item.id !== id)
  }

  const selfMember = computed(() =>
    members.value.find(member => member.rel === 'self') ?? null,
  )

  return {
    profile,
    members,
    selfMember,
    load,
    updateProfile,
    addMember,
    updateMember,
    removeMember,
  }
})
