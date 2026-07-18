import { defineStore } from 'pinia'

export type Screen = 'login' | 'onboard' | 'register-onboard' | 'app'

export const useAuthStore = defineStore('auth', () => {
  const { $repo } = useNuxtApp()

  const screen = ref<Screen>('login')
  const userId = ref<string | null>(null)
  const isLoading = ref(false)

  async function restoreSession() {
    const user = await $repo.auth.currentUser()
    if (user) {
      userId.value = user.userId
      screen.value = 'app'
    }
  }

  async function login(email: string, password: string) {
    isLoading.value = true
    try {
      const user = await $repo.auth.login(email, password)
      userId.value = user.userId
      screen.value = 'onboard'
    } finally {
      isLoading.value = false
    }
  }

  async function register(email: string, password: string) {
    isLoading.value = true
    try {
      const user = await $repo.auth.register(email, password)
      userId.value = user.userId
      screen.value = 'register-onboard'
    } finally {
      isLoading.value = false
    }
  }

  async function logout() {
    await $repo.auth.logout()
    userId.value = null
    screen.value = 'login'
  }

  function goToApp() {
    screen.value = 'app'
  }

  return {
    screen,
    userId,
    isLoading,
    restoreSession,
    login,
    register,
    logout,
    goToApp,
  }
})
