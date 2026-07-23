import { defineStore } from 'pinia'

export type Tab = 'memo' | 'tasks' | 'cal' | 'lifeplan' | 'acc'

interface Toast {
  id: number
  msg: string
}

export interface ConfirmModalOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  icon?: string
  danger?: boolean
}

interface ConfirmModalState {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  icon: string
  danger: boolean
}

export const useUiStore = defineStore('ui', () => {
  const tab = ref<Tab>('memo')
  const toasts = ref<Toast[]>([])
  const sideMenuOpen = ref(false)
  const accDeepLink = ref<string | null>(null)
  const confirmState = ref<ConfirmModalState | null>(null)

  let toastId = 0
  let confirmResolver: ((confirmed: boolean) => void) | null = null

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

  function confirmModal(options: ConfirmModalOptions): Promise<boolean> {
    if (confirmResolver) confirmResolver(false)
    confirmState.value = {
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? '削除',
      cancelLabel: options.cancelLabel ?? 'キャンセル',
      icon: options.icon ?? '🗑️',
      danger: options.danger ?? true,
    }
    return new Promise<boolean>((resolve) => {
      confirmResolver = resolve
    })
  }

  function resolveConfirm(confirmed: boolean) {
    const resolve = confirmResolver
    confirmResolver = null
    confirmState.value = null
    resolve?.(confirmed)
  }

  return {
    tab,
    toasts,
    sideMenuOpen,
    accDeepLink,
    confirmState,
    setTab,
    showToast,
    dismissToast,
    openSideMenu,
    closeSideMenu,
    setAccDeepLink,
    clearAccDeepLink,
    confirmModal,
    resolveConfirm,
  }
})
