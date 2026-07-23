<script setup lang="ts">
import { useUiStore } from '~/stores/ui'

withDefaults(defineProps<{
  title: string
  sub?: string
  back?: boolean
}>(), {
  sub: '',
  back: false,
})

const emit = defineEmits<{
  back: []
}>()

const ui = useUiStore()
</script>

<template>
  <div
    style="height:54px;padding:0 16px;flex-shrink:0;display:flex;
      align-items:center;justify-content:space-between;background:white;
      box-shadow:0 2px 8px rgba(28,25,23,.05);position:relative;z-index:20"
  >
    <button
      v-if="back"
      style="background:none;border:none;cursor:pointer;padding:0;
        display:flex;align-items:center;justify-content:center;margin-right:10px"
      type="button"
      aria-label="戻る"
      @click="emit('back')"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>

    <div style="flex:1;min-width:0">
      <div style="font-size:18px;font-weight:700;color:#1C1917;letter-spacing:-.2px">
        {{ title }}
      </div>
      <div v-if="sub" style="font-size:10px;color:#A8A29E;margin-top:1px">
        {{ sub }}
      </div>
    </div>

    <div style="display:flex;gap:6px;align-items:center;flex-shrink:0">
      <slot name="right" />
      <button
        v-if="!back"
        style="width:32px;height:32px;border-radius:11px;border:none;
          background:#FFE4C4;cursor:pointer;display:flex;align-items:center;
          justify-content:center;flex-shrink:0"
        type="button"
        aria-label="メニューを開く"
        @click="ui.openSideMenu()"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>
    </div>
  </div>
</template>

