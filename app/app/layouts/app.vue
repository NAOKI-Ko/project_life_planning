<script setup lang="ts">
import { useUiStore, type Tab } from '~/stores/ui'

interface TabItem {
  key: Tab
  icon: string
  label: string
  path: string
}

const ui = useUiStore()
const router = useRouter()
const route = useRoute()

const TABS: TabItem[] = [
  { key: 'memo', icon: '📝', label: 'メモ', path: '/app/memo' },
  { key: 'tasks', icon: '✅', label: 'タスク', path: '/app/tasks' },
  { key: 'cal', icon: '📅', label: 'カレンダー', path: '/app/calendar' },
  { key: 'lifeplan', icon: '🌿', label: 'ライフ', path: '/app/lifeplan' },
  { key: 'acc', icon: '👤', label: 'アカウント', path: '/app/account' },
]

const PAGE_TITLES: Record<Tab, string> = {
  memo: 'メモ',
  tasks: 'タスク',
  cal: 'カレンダー',
  lifeplan: 'ライフプラン',
  acc: 'アカウント',
}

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
  <div
    :style="{
      width: '100%',
      maxWidth: '430px',
      height: '100svh',
      margin: '0 auto',
      background: '#FFF8F0',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
      fontFamily: '\'Hiragino Sans\', \'Helvetica Neue\', sans-serif',
    }"
  >
    <div
      style="position:absolute;bottom:78px;left:14px;right:14px;
        z-index:90;display:flex;flex-direction:column;gap:6px;
        pointer-events:none"
    >
      <div
        v-for="toast in ui.toasts"
        :key="toast.id"
        style="padding:10px 14px;background:#1C1917;color:white;
          border-radius:13px;font-size:12px;
          box-shadow:0 6px 20px rgba(30,27,58,.25);
          animation:fadeIn .2s ease"
      >
        {{ toast.msg }}
      </div>
    </div>

    <Transition name="fade">
      <div
        v-if="ui.sideMenuOpen"
        style="position:absolute;inset:0;
          background:rgba(28,25,23,.45);z-index:120;display:flex"
        @click="ui.closeSideMenu()"
      >
        <div
          style="width:76%;max-width:290px;height:100%;
            background:linear-gradient(135deg,#F97316 0%,#EAB308 100%);
            box-shadow:6px 0 28px rgba(28,25,23,.22);
            padding:26px 18px;display:flex;flex-direction:column;
            position:relative;overflow:hidden"
          @click.stop
        >
          <div
            style="position:absolute;top:-60px;right:-60px;width:220px;
              height:220px;border-radius:50%;background:rgba(255,255,255,.12)"
          />
          <div
            style="position:absolute;top:120px;left:-70px;width:160px;
              height:160px;border-radius:50%;background:rgba(255,255,255,.08)"
          />
          <div
            style="position:absolute;bottom:60px;right:-40px;width:140px;
              height:140px;border-radius:50%;background:rgba(255,255,255,.10)"
          />

          <div
            style="position:relative;z-index:1;display:flex;
              flex-direction:column;flex:1"
          >
            <div
              style="display:flex;align-items:center;gap:11px;
                margin-bottom:26px;padding:0 4px"
            >
              <div
                style="width:44px;height:44px;border-radius:14px;
                  background:rgba(255,255,255,.22);display:flex;
                  align-items:center;justify-content:center;
                  font-size:20px;backdrop-filter:blur(4px)"
              >
                🌿
              </div>
              <div>
                <div
                  style="font-size:16px;font-weight:800;color:white;
                    letter-spacing:-.3px"
                >
                  ASU.
                </div>
                <div style="font-size:10px;color:rgba(255,255,255,.75)">
                  明日をちょっと、整える。
                </div>
              </div>
            </div>

            <button
              v-for="tab in TABS"
              :key="tab.key"
              :style="{
                display: 'flex',
                alignItems: 'center',
                gap: '13px',
                padding: '12px 13px',
                borderRadius: '14px',
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
                marginBottom: '4px',
                background: ui.tab === tab.key
                  ? 'rgba(255,255,255,.22)' : 'transparent',
                color: 'white',
                fontSize: '13px',
                fontWeight: ui.tab === tab.key ? '700' : '500',
                textAlign: 'left',
                backdropFilter: ui.tab === tab.key ? 'blur(4px)' : 'none',
              }"
              type="button"
              @click="navigate(tab)"
            >
              <span style="font-size:17px;width:22px;text-align:center">
                {{ tab.icon }}
              </span>
              {{ tab.label }}
              <span
                v-if="ui.tab === tab.key"
                style="margin-left:auto;width:6px;height:6px;
                  border-radius:50%;background:white"
              />
            </button>

            <div style="flex:1" />

            <button
              style="padding:11px 0;border-radius:13px;
                border:1.5px solid rgba(255,255,255,.35);
                background:rgba(255,255,255,.08);color:white;
                font-size:12px;font-weight:600;cursor:pointer;
                font-family:inherit"
              type="button"
              @click="ui.closeSideMenu()"
            >
              閉じる ✕
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <div
      style="height:54px;padding:0 16px;flex-shrink:0;
        display:flex;align-items:center;justify-content:space-between;
        background:white;box-shadow:0 2px 8px rgba(28,25,23,.05)"
    >
      <div style="flex:1;min-width:0">
        <div
          style="font-size:18px;font-weight:700;color:#1C1917;
            letter-spacing:-.2px"
        >
          {{ PAGE_TITLES[ui.tab] }}
        </div>
      </div>

      <button
        style="width:32px;height:32px;border-radius:11px;border:none;
          background:#FFE4C4;cursor:pointer;display:flex;
          align-items:center;justify-content:center;flex-shrink:0"
        type="button"
        @click="ui.openSideMenu()"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#EA580C"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>
    </div>

    <div style="flex:1;overflow:hidden;display:flex;flex-direction:column">
      <slot />
    </div>

    <div
      style="display:flex;border-top:1px solid rgba(234,88,12,.1);
        background:white;padding-bottom:env(safe-area-inset-bottom);
        flex-shrink:0;height:58px"
    >
      <button
        v-for="tab in TABS"
        :key="tab.key"
        :style="{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '2px',
          border: 'none',
          background: 'none',
          cursor: 'pointer',
          fontFamily: 'inherit',
          padding: '6px 0',
          position: 'relative',
        }"
        type="button"
        @click="navigate(tab)"
      >
        <div
          :style="{
            position: 'absolute',
            top: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: ui.tab === tab.key ? '20px' : '0',
            height: '2px',
            borderRadius: '0 0 2px 2px',
            background: 'linear-gradient(135deg,#F97316,#EAB308)',
            transition: 'width .2s',
          }"
        />
        <span style="font-size:20px;line-height:1">{{ tab.icon }}</span>
        <span
          :style="{
            fontSize: '10px',
            fontWeight: ui.tab === tab.key ? '700' : '400',
            color: ui.tab === tab.key ? '#EA580C' : '#A8A29E',
            transition: 'color .2s',
          }"
        >
          {{ tab.label }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity .25s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
