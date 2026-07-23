<script setup lang="ts">
import { useUiStore, type Tab } from '~/stores/ui'

interface TabItem {
  key: Tab
  label: string
  path: string
}

const ui = useUiStore()
const router = useRouter()
const route = useRoute()

const TABS: TabItem[] = [
  { key: 'memo', label: 'メモ', path: '/app/memo' },
  { key: 'tasks', label: 'タスク', path: '/app/tasks' },
  { key: 'cal', label: 'カレンダー', path: '/app/calendar' },
  { key: 'lifeplan', label: 'ライフプラン', path: '/app/lifeplan' },
  { key: 'acc', label: 'アカウント', path: '/app/account' },
]

function navigate(tab: TabItem) {
  ui.setTab(tab.key)
  ui.closeSideMenu()
  router.push(tab.path)
}

watchEffect(() => {
  const matched = TABS.find(tab => route.path.startsWith(tab.path))
  if (matched) ui.setTab(matched.key)
})
</script>

<template>
  <div class="app-shell">
    <div class="toast-layer">
      <div v-for="toast in ui.toasts" :key="toast.id" class="toast">
        {{ toast.msg }}
      </div>
    </div>

    <Transition name="fade">
      <div v-if="ui.sideMenuOpen" class="drawer-overlay" @click="ui.closeSideMenu()">
        <div class="drawer" @click.stop>
          <div class="blob blob-one" />
          <div class="blob blob-two" />
          <div class="blob blob-three" />
          <div class="drawer-content">
            <div class="brand">
              <div class="brand-mark">🌿</div>
              <div>
                <div class="brand-name">ASU.</div>
                <div class="brand-copy">明日をちょっと、整える。</div>
              </div>
            </div>

            <button
              v-for="tab in TABS"
              :key="tab.key"
              :class="['drawer-item', { active: ui.tab === tab.key }]"
              type="button"
              @click="navigate(tab)"
            >
              <span class="drawer-icon">
                {{ tab.key === 'memo' ? '📝' : tab.key === 'tasks' ? '✅' : tab.key === 'cal' ? '📅' : tab.key === 'lifeplan' ? '🌿' : '👤' }}
              </span>
              {{ tab.label }}
              <span v-if="ui.tab === tab.key" class="active-dot" />
            </button>

            <div style="flex:1" />
            <button class="drawer-close" type="button" @click="ui.closeSideMenu()">
              閉じる ✕
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <main class="app-content">
      <slot />
    </main>

    <nav class="bottom-nav" aria-label="メインナビゲーション">
      <button
        v-for="tab in TABS"
        :key="tab.key"
        :class="['nav-item', { active: ui.tab === tab.key }]"
        type="button"
        @click="navigate(tab)"
      >
        <span class="nav-icon">
          <svg v-if="tab.key === 'memo'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          <svg v-else-if="tab.key === 'tasks'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <svg v-else-if="tab.key === 'cal'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="3" /><path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <svg v-else-if="tab.key === 'lifeplan'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 21s-7-4.35-9.5-9A5.5 5.5 0 0112 5.5 5.5 5.5 0 0121.5 12c-2.5 4.65-9.5 9-9.5 9z" />
          </svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.5-7 8-7s8 3 8 7" />
          </svg>
        </span>
        <span class="nav-label">{{ tab.label }}</span>
      </button>
    </nav>

    <Transition name="fade">
      <div
        v-if="ui.confirmState"
        class="confirm-overlay"
        role="dialog"
        aria-modal="true"
        :aria-label="ui.confirmState.title"
        @click.self="ui.resolveConfirm(false)"
      >
        <div class="confirm-card">
          <div class="confirm-icon">{{ ui.confirmState.icon }}</div>
          <div class="confirm-title">{{ ui.confirmState.title }}</div>
          <div class="confirm-message">{{ ui.confirmState.message }}</div>
          <div class="confirm-actions">
            <button type="button" class="confirm-cancel" @click="ui.resolveConfirm(false)">
              {{ ui.confirmState.cancelLabel }}
            </button>
            <button
              type="button"
              :class="ui.confirmState.danger ? 'confirm-danger' : 'confirm-primary'"
              @click="ui.resolveConfirm(true)"
            >
              {{ ui.confirmState.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app-shell{width:100%;max-width:430px;height:100svh;margin:0 auto;background:#FFF8F0;display:flex;flex-direction:column;position:relative;overflow:hidden;font-family:'Hiragino Sans','Helvetica Neue',sans-serif}.app-content{flex:1;overflow:hidden;display:flex;flex-direction:column;position:relative}.toast-layer{position:absolute;bottom:78px;left:14px;right:14px;z-index:190;display:flex;flex-direction:column;gap:6px;pointer-events:none}.toast{padding:10px 14px;background:#1C1917;color:white;border-radius:13px;font-size:12px;box-shadow:0 6px 20px rgba(30,27,58,.25);animation:fade-in .2s ease}.drawer-overlay{position:absolute;inset:0;background:rgba(28,25,23,.45);z-index:220;display:flex}.drawer{width:76%;max-width:290px;height:100%;background:linear-gradient(135deg,#F97316,#EAB308);box-shadow:6px 0 28px rgba(28,25,23,.22);padding:26px 18px;display:flex;flex-direction:column;position:relative;overflow:hidden}.drawer-content{position:relative;z-index:1;display:flex;flex-direction:column;flex:1}.blob{position:absolute;border-radius:50%;background:rgba(255,255,255,.1)}.blob-one{top:-60px;right:-60px;width:220px;height:220px;background:rgba(255,255,255,.12)}.blob-two{top:120px;left:-70px;width:160px;height:160px;background:rgba(255,255,255,.08)}.blob-three{bottom:60px;right:-40px;width:140px;height:140px}.brand{display:flex;align-items:center;gap:11px;margin-bottom:26px;padding:0 4px}.brand-mark{width:44px;height:44px;border-radius:14px;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:20px;backdrop-filter:blur(4px)}.brand-name{font-size:16px;font-weight:800;color:white;letter-spacing:-.3px}.brand-copy{font-size:10px;color:rgba(255,255,255,.75)}.drawer-item{display:flex;align-items:center;gap:13px;padding:12px 13px;border-radius:14px;border:none;cursor:pointer;font-family:inherit;margin-bottom:4px;background:transparent;color:white;font-size:13px;font-weight:500;text-align:left}.drawer-item.active{background:rgba(255,255,255,.22);font-weight:700;backdrop-filter:blur(4px)}.drawer-icon{font-size:17px;width:22px;text-align:center}.active-dot{margin-left:auto;width:6px;height:6px;border-radius:50%;background:white}.drawer-close{padding:11px 0;border-radius:13px;border:1.5px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:white;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit}.bottom-nav{height:62px;background:white;box-shadow:0 -2px 10px rgba(28,25,23,.06);display:flex;align-items:stretch;flex-shrink:0;padding:0 2px;padding-bottom:env(safe-area-inset-bottom)}.nav-item{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:none;background:transparent;cursor:pointer;font-family:inherit;color:rgba(91,95,239,.35);padding:0}.nav-item.active{color:#EA580C}.nav-icon{width:30px;height:30px;border-radius:11px;display:flex;align-items:center;justify-content:center}.nav-item.active .nav-icon{background:#FFE4C4}.nav-label{font-size:9px;font-weight:400;white-space:nowrap}.nav-item.active .nav-label{font-weight:700}.confirm-overlay{position:absolute;inset:0;background:rgba(30,27,58,.45);z-index:300;display:flex;align-items:center;justify-content:center}.confirm-card{background:white;border-radius:20px;padding:24px 22px;width:80%;max-width:280px;text-align:center;box-shadow:0 18px 44px rgba(28,25,23,.22)}.confirm-icon{font-size:30px;margin-bottom:8px}.confirm-title{font-size:14px;font-weight:700;color:#1C1917;margin-bottom:6px}.confirm-message{font-size:12px;color:#78716C;line-height:1.6;white-space:pre-line;margin-bottom:20px}.confirm-actions{display:flex;gap:8px}.confirm-actions button{flex:1;padding:10px 0;border:none;border-radius:12px;cursor:pointer;font-size:13px;font-family:inherit;font-weight:600}.confirm-cancel{background:#FFE4C4;color:#78716C}.confirm-danger{background:#DC2626;color:white}.confirm-primary{background:linear-gradient(135deg,#F97316,#EAB308);color:white}.fade-enter-active,.fade-leave-active{transition:opacity .25s}.fade-enter-from,.fade-leave-to{opacity:0}@keyframes fade-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
</style>
