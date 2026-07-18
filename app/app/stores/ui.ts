import { defineStore } from 'pinia'

export type Tab = 'memo' | 'tasks' | 'cal' | 'lifeplan' | 'acc'

interface Toast {
  id: number
  msg: string
}

export const useUiStore = defineStore('ui', () => {
  const tab = ref<Tab>('memo')
  const toasts = ref<Toast[]>([])
  const sideMenuOpen = ref(false)
  const accDeepLink = ref<string | null>(null)

  let toastId = 0

  function setTab(t: Tab) {
    tab.value = t
  }

  function showToast(msg: string) {
    const id = toastId++
    toasts.value.push({ id, msg })
    setTimeout(() => dismissToast(id), 2600)
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function openSideMenu() {
    sideMenuOpen.value = true
  }

  function closeSideMenu() {
    sideMenuOpen.value = false
  }

  function setAccDeepLink(link: string | null) {
    accDeepLink.value = link
  }

  function clearAccDeepLink() {
    accDeepLink.value = null
  }

  return {
    tab,
    toasts,
    sideMenuOpen,
    accDeepLink,
    setTab,
    showToast,
    dismissToast,
    openSideMenu,
    closeSideMenu,
    setAccDeepLink,
    clearAccDeepLink,
  }
})
