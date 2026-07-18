<script setup lang="ts">
import type { SkillLog } from '~/types'
import { todayStr, daysAgoStr } from '~/utils/date'

const props = defineProps<{
  log: SkillLog[]
  color: string
}>()

const days = computed(() => {
  return Array.from({ length: 7 }, (_, i) => {
    const date = daysAgoStr(6 - i)
    const minutes = props.log
      .filter(l => l.date === date)
      .reduce((sum, l) => sum + l.minutes, 0)
    const d = new Date(date)
    const label = `${d.getMonth() + 1}/${d.getDate()}`
    const isToday = date === todayStr()
    return { date, minutes, label, isToday }
  })
})

const W = 280
const H = 80
const PAD = { top: 8, bottom: 20, left: 8, right: 8 }
const chartW = W - PAD.left - PAD.right
const chartH = H - PAD.top - PAD.bottom

const maxMin = computed(() =>
  Math.max(...days.value.map(d => d.minutes), 1),
)

function xPos(i: number) {
  return PAD.left + (i / 6) * chartW
}

function yPos(minutes: number) {
  return PAD.top + chartH - (minutes / maxMin.value) * chartH
}

const polyline = computed(() =>
  days.value.map((d, i) => `${xPos(i)},${yPos(d.minutes)}`).join(' '),
)

const areaPath = computed(() => {
  const pts = days.value
    .map((d, i) => `${xPos(i)},${yPos(d.minutes)}`)
    .join(' L ')
  const lastX = xPos(6)
  const firstX = xPos(0)
  const baseY = PAD.top + chartH
  return `M ${firstX},${baseY} L ${pts} L ${lastX},${baseY} Z`
})

const gradId = computed(() => `grad-${props.color.replace('#', '')}`)
</script>

<template>
  <svg
    :width="W"
    :height="H"
    :viewBox="`0 0 ${W} ${H}`"
    style="width:100%;height:auto;overflow:visible"
  >
    <defs>
      <linearGradient :id="gradId" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" :stop-color="color" stop-opacity="0.3" />
        <stop offset="100%" :stop-color="color" stop-opacity="0.02" />
      </linearGradient>
    </defs>

    <path
      :d="areaPath"
      :fill="`url(#${gradId})`"
    />

    <polyline
      :points="polyline"
      fill="none"
      :stroke="color"
      stroke-width="2"
      stroke-linejoin="round"
      stroke-linecap="round"
    />

    <circle
      v-for="(d, i) in days"
      :key="d.date"
      :cx="xPos(i)"
      :cy="yPos(d.minutes)"
      :r="d.isToday ? 5 : 3"
      :fill="d.isToday ? color : 'white'"
      :stroke="color"
      stroke-width="2"
    />

    <text
      v-for="(d, i) in days"
      :key="'label-' + d.date"
      :x="xPos(i)"
      :y="H - 2"
      text-anchor="middle"
      font-size="9"
      :fill="d.isToday ? color : '#A8A29E'"
      :font-weight="d.isToday ? '700' : '400'"
    >
      {{ d.label }}
    </text>
  </svg>
</template>
