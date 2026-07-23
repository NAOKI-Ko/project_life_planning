<script setup lang="ts">
import { daysAgoStr, fromDateStr } from '~/utils/date'
import type { SkillLog } from '~/types'

const props = defineProps<{ log: SkillLog[], color: string }>()
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const
const W = 280
const H = 64
const PAD = 6

const days = computed(() => Array.from({ length: 7 }, (_, index) => {
  const date = daysAgoStr(6 - index)
  const value = props.log.filter(item => item.date === date).reduce((sum, item) => sum + item.minutes, 0)
  return { date, value, weekday: WEEKDAYS[fromDateStr(date).getDay()] }
}))
const maxValue = computed(() => Math.max(...days.value.map(day => day.value), 30))
const points = computed(() => days.value.map((day, index) => ({
  x: PAD + index * ((W - PAD * 2) / 6),
  y: H - PAD - (day.value / maxValue.value) * (H - PAD * 2),
})))
const linePath = computed(() => points.value.map((point, index) => `${index ? 'L' : 'M'}${point.x} ${point.y}`).join(' '))
const areaPath = computed(() => {
  const first = points.value[0]
  const last = points.value[points.value.length - 1]
  if (!first || !last) return ''
  return `${linePath.value} L ${last.x} ${H - PAD} L ${first.x} ${H - PAD} Z`
})
const total = computed(() => days.value.reduce((sum, day) => sum + day.value, 0))
const gradientId = computed(() => `skill-gradient-${props.color.replace('#', '')}`)
function formatMinutes(minutes: number): string {
  return minutes < 60 ? `${minutes}分` : `${(minutes / 60).toFixed(1)}h`
}
</script>

<template>
  <div style="margin-top:10px">
    <div class="chart-heading"><span>直近7日間の学習時間</span><strong :style="{ color }">週合計 {{ formatMinutes(total) }}</strong></div>
    <svg :viewBox="`0 0 ${W} ${H}`" style="width:100%;height:64px;display:block">
      <defs><linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" :stop-color="color" stop-opacity=".32" /><stop offset="100%" :stop-color="color" stop-opacity="0" /></linearGradient></defs>
      <path :d="areaPath" :fill="`url(#${gradientId})`" />
      <path :d="linePath" fill="none" :stroke="color" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      <circle v-for="(point, index) in points" :key="index" :cx="point.x" :cy="point.y" :r="index === points.length - 1 ? 4 : 2.5" fill="white" :stroke="color" stroke-width="2" />
    </svg>
    <div class="weekdays"><span v-for="(day, index) in days" :key="day.date" :style="{ color: index === days.length - 1 ? color : '#A8A29E', fontWeight: index === days.length - 1 ? '700' : '400' }">{{ day.weekday }}</span></div>
  </div>
</template>

<style scoped>
.chart-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:2px}.chart-heading span{font-size:9px;font-weight:700;color:#A8A29E}.chart-heading strong{font-size:10px;font-weight:800}.weekdays{display:flex;margin-top:2px}.weekdays span{font-size:8px;flex:1;text-align:center}
</style>

