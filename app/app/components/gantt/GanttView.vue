<script setup lang="ts">
import { useGoalsStore } from '~/stores/goals'
import { useTasksStore } from '~/stores/tasks'
import { fromDateStr, todayStr } from '~/utils/date'
import type { Task } from '~/types'

type Unit = 'day' | 'month' | 'year'
interface Tick { offset: number, label: string }
interface Geometry { left: number, width: number, top: number, color: string }
interface Group { key: string, title: string, color: string, tasks: Task[] }
interface ChartModel {
  chartWidth: number
  todayOffset: number
  ticks: Tick[]
  groups: Group[]
  geometry: Record<string, Geometry>
  totalHeight: number
}

const emit = defineEmits<{ openTask: [task: Task] }>()
const tasksStore = useTasksStore()
const goalsStore = useGoalsStore()

const unit = ref<Unit>('day')
const linkFrom = ref<string | null>(null)

const ROW_H = 46
const GROUP_H = 32
const LABEL_W = 118
const GROUP_COLORS = ['#EA580C', '#15803D', '#B45309', '#0284C7', '#EC4899'] as const
const DAY_WIDTH: Record<Unit, number> = { day: 30, month: 6, year: 1.2 }

function dayDiff(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86400000)
}

const chart = computed<ChartModel | null>(() => {
  const scheduled = tasksStore.tasks.filter(task => Boolean(task.date))
  if (!scheduled.length) return null

  const first = scheduled[0]
  if (!first?.date) return null
  let minDate = fromDateStr(first.date)
  let maxDate = fromDateStr(first.deadline || first.date)
  for (const task of scheduled) {
    if (!task.date) continue
    const start = fromDateStr(task.date)
    const end = fromDateStr(task.deadline || task.date)
    if (start < minDate) minDate = start
    if (end > maxDate) maxDate = end
  }
  minDate = new Date(minDate)
  maxDate = new Date(maxDate)
  if (unit.value === 'day') {
    minDate.setDate(minDate.getDate() - 2)
    maxDate.setDate(maxDate.getDate() + 2)
  } else if (unit.value === 'month') {
    minDate.setMonth(minDate.getMonth() - 1, 1)
    maxDate.setMonth(maxDate.getMonth() + 2, 0)
  } else {
    minDate = new Date(minDate.getFullYear() - 1, 0, 1)
    maxDate = new Date(maxDate.getFullYear() + 1, 11, 31)
  }

  const dayWidth = DAY_WIDTH[unit.value]
  const totalDays = Math.max(7, dayDiff(minDate, maxDate) + 1)
  const chartWidth = totalDays * dayWidth
  const todayOffset = Math.min(Math.max(dayDiff(minDate, fromDateStr(todayStr())), 0), totalDays) * dayWidth
  const ticks: Tick[] = []
  if (unit.value === 'day') {
    for (let i = 0; i < totalDays; i += 4) {
      const date = new Date(minDate)
      date.setDate(date.getDate() + i)
      ticks.push({ offset: i * dayWidth, label: `${date.getMonth() + 1}/${date.getDate()}` })
    }
  } else if (unit.value === 'month') {
    let date = new Date(minDate.getFullYear(), minDate.getMonth(), 1)
    while (date <= maxDate) {
      ticks.push({ offset: dayDiff(minDate, date) * dayWidth, label: `${date.getFullYear()}/${date.getMonth() + 1}` })
      date = new Date(date.getFullYear(), date.getMonth() + 1, 1)
    }
  } else {
    let date = new Date(minDate.getFullYear(), 0, 1)
    while (date <= maxDate) {
      ticks.push({ offset: dayDiff(minDate, date) * dayWidth, label: `${date.getFullYear()}年` })
      date = new Date(date.getFullYear() + 1, 0, 1)
    }
  }

  const grouped = new Map<string, Task[]>()
  for (const task of scheduled) {
    const key = task.goalId || 'none'
    grouped.set(key, [...(grouped.get(key) ?? []), task])
  }
  const groups: Group[] = [...grouped.entries()].map(([key, tasks], index) => ({
    key,
    title: goalsStore.goals.find(goal => goal.id === key)?.title ?? 'その他のタスク',
    color: GROUP_COLORS[index % GROUP_COLORS.length] ?? '#EA580C',
    tasks,
  }))

  const geometry: Record<string, Geometry> = {}
  let top = 34
  for (const group of groups) {
    top += GROUP_H
    for (const task of group.tasks) {
      if (!task.date) continue
      const start = fromDateStr(task.date)
      const end = fromDateStr(task.deadline || task.date)
      const left = dayDiff(minDate, start) * dayWidth
      const widthDays = Math.max(1, dayDiff(start, end) + 1)
      const minimum = unit.value === 'day' ? 27 : unit.value === 'month' ? 14 : 8
      geometry[task.id] = {
        left,
        width: Math.max(dayWidth * 0.9, widthDays * dayWidth, minimum),
        top: top + ROW_H / 2,
        color: group.color,
      }
      top += ROW_H
    }
  }

  return { chartWidth, todayOffset, ticks, groups, geometry, totalHeight: top }
})

function statusLabel(task: Task): string {
  if (task.done || task.status === 'done') return '完了'
  if (task.status === 'in_progress') return '進行中'
  return '未着手'
}
function statusPct(task: Task): number {
  if (task.done || task.status === 'done') return 100
  if (task.status === 'in_progress') return 50
  return 0
}

async function connect(taskId: string) {
  if (!linkFrom.value) {
    linkFrom.value = taskId
    return
  }
  if (linkFrom.value === taskId) {
    linkFrom.value = null
    return
  }
  await tasksStore.updateTask(linkFrom.value, { nextTaskId: taskId })
  linkFrom.value = null
}

async function unlink(taskId: string) {
  await tasksStore.updateTask(taskId, { nextTaskId: null })
}
</script>

<template>
  <div>
    <div class="intro">
      <span>📅 横スクロール・バーをタップで詳細</span>
      <button v-if="linkFrom" type="button" @click="linkFrom = null">連結キャンセル</button>
    </div>
    <div class="units">
      <button v-for="item in [{ key: 'day', label: '日' }, { key: 'month', label: '月' }, { key: 'year', label: '年' }]" :key="item.key" :class="{ active: unit === item.key }" type="button" @click="unit = item.key as Unit">{{ item.label }}</button>
    </div>

    <div v-if="!chart" class="empty">
      スケジュール（開始日）が設定されたタスクがありません。<br>タスクの編集で「期日」を設定すると、ここにバーで表示されます。
    </div>

    <template v-else>
      <div class="chart-scroll">
        <div class="chart" :style="{ minWidth: `${LABEL_W + chart.chartWidth}px` }">
          <div class="chart-header">
            <div class="sticky-label header-label" :style="{ width: `${LABEL_W}px` }">Timeline</div>
            <div class="timeline" :style="{ width: `${chart.chartWidth}px` }">
              <div v-for="(tick, i) in chart.ticks" :key="`${tick.label}-${i}`" class="tick" :style="{ left: `${tick.offset}px`, borderLeft: i ? '1px solid rgba(28,25,23,.06)' : 'none' }">{{ tick.label }}</div>
            </div>
          </div>

          <div class="grid" :style="{ left: `${LABEL_W}px` }">
            <span v-for="(tick, i) in chart.ticks" v-show="i > 0" :key="i" :style="{ left: `${tick.offset}px` }" />
            <i :style="{ left: `${chart.todayOffset}px` }" />
          </div>

          <svg :width="chart.chartWidth" :height="chart.totalHeight" class="arrows" :style="{ left: `${LABEL_W}px` }">
            <defs><marker id="gantt-arrow" marker-width="8" marker-height="8" ref-x="6" ref-y="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#EA580C" /></marker></defs>
            <template v-for="task in tasksStore.tasks" :key="task.id">
              <path
                v-if="task.nextTaskId && chart.geometry[task.id] && chart.geometry[task.nextTaskId]"
                :d="`M${(chart.geometry[task.id]?.left ?? 0) + (chart.geometry[task.id]?.width ?? 0)},${chart.geometry[task.id]?.top ?? 0} C${(chart.geometry[task.id]?.left ?? 0) + (chart.geometry[task.id]?.width ?? 0) + 22},${chart.geometry[task.id]?.top ?? 0} ${(chart.geometry[task.nextTaskId]?.left ?? 0) - 22},${chart.geometry[task.nextTaskId]?.top ?? 0} ${chart.geometry[task.nextTaskId]?.left ?? 0},${chart.geometry[task.nextTaskId]?.top ?? 0}`"
                fill="none" stroke="#EA580C" stroke-width="1.8" stroke-dasharray="3 3" marker-end="url(#gantt-arrow)" opacity=".75"
              />
            </template>
          </svg>

          <template v-for="group in chart.groups" :key="group.key">
            <div class="group-row">
              <div class="sticky-label group-label" :style="{ width: `${LABEL_W}px`, color: group.color }">{{ group.title }}</div>
              <div :style="{ width: `${chart.chartWidth}px` }" />
            </div>
            <div v-for="task in group.tasks" :key="task.id" class="task-line">
              <div class="sticky-label task-label" :style="{ width: `${LABEL_W}px` }">{{ task.text }}</div>
              <div class="task-timeline" :style="{ width: `${chart.chartWidth}px` }">
                <div class="guide" />
                <div
                  v-if="chart.geometry[task.id]"
                  class="bar"
                  :class="{ linking: linkFrom === task.id }"
                  :style="{
                    left: `${chart.geometry[task.id]?.left ?? 0}px`,
                    width: `${chart.geometry[task.id]?.width ?? 0}px`,
                    color: linkFrom === task.id ? 'white' : group.color,
                    background: linkFrom === task.id ? group.color : `${group.color}26`,
                    borderColor: group.color,
                    boxShadow: linkFrom === task.id ? `0 0 0 2px ${group.color}55` : 'none',
                  }"
                  @click="emit('openTask', task)"
                >
                  <span class="bar-dot" :style="{ borderColor: group.color }" />
                  <span v-if="unit === 'day'" class="bar-label">{{ statusLabel(task) }}</span>
                  <span v-if="(chart.geometry[task.id]?.width ?? 0) > 60" class="bar-pct">{{ statusPct(task) }}%</span>
                  <button v-if="(chart.geometry[task.id]?.width ?? 0) > 50" type="button" title="次のタスクに連結" @click.stop="connect(task.id)">🔗</button>
                  <button v-if="task.nextTaskId && (chart.geometry[task.id]?.width ?? 0) > 50" type="button" title="連結解除" @click.stop="unlink(task.id)">✕</button>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>

      <div class="legend">
        <div v-for="group in chart.groups" :key="group.key"><span :style="{ background: group.color }" />{{ group.title }}</div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.intro{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px;font-size:11px;color:#A8A29E;line-height:1.6}.intro button{font-size:10px;color:#DC2626;background:#FECACA;border:none;border-radius:9px;padding:2px 9px;cursor:pointer;font-family:inherit;font-weight:700}.units{display:flex;background:#FFE4C4;border-radius:11px;padding:3px;margin-bottom:10px;gap:2px}.units button{flex:1;padding:6px 0;font-size:12px;border:none;background:transparent;border-radius:8px;cursor:pointer;color:#A8A29E;font-family:inherit}.units button.active{background:white;color:#EA580C;font-weight:700;box-shadow:0 2px 6px rgba(91,95,239,.15)}.empty{text-align:center;padding:50px 20px;font-size:13px;color:#A8A29E;line-height:1.7}.chart-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:16px;background:white;box-shadow:0 2px 14px rgba(28,25,23,.07);padding-bottom:4px}.chart{position:relative}.chart-header{display:flex;height:34px;border-radius:16px 16px 0 0;background:#FFF3E0}.sticky-label{position:sticky;left:0;z-index:4;flex-shrink:0;background:white;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.header-label{background:#FFF3E0;display:flex;align-items:center;padding:0 12px;font-size:11px;font-weight:700;color:#1C1917}.timeline{position:relative;flex-shrink:0}.tick{position:absolute;top:0;height:34px;display:flex;align-items:center;font-size:10px;color:#78716C;font-weight:600;padding-left:4px;white-space:nowrap}.grid{position:absolute;top:34px;right:0;bottom:0;pointer-events:none}.grid span{position:absolute;top:0;bottom:0;width:1px;background:rgba(28,25,23,.05)}.grid i{position:absolute;top:0;bottom:0;width:2px;background:#EA580C;box-shadow:0 0 6px rgba(234,88,12,.53)}.arrows{position:absolute;top:0;pointer-events:none;overflow:visible}.group-row{display:flex;height:32px;align-items:center;background:white}.group-label{padding:0 12px;font-size:12px;font-weight:800}.task-line{display:flex;height:46px;align-items:center;background:white}.task-label{padding:0 12px;font-size:11px;color:#44403C;font-weight:500}.task-timeline{position:relative;flex-shrink:0;height:46px}.guide{position:absolute;top:50%;left:0;right:0;height:1px;background:rgba(28,25,23,.06)}.bar{position:absolute;top:50%;transform:translateY(-50%);height:26px;border-radius:13px;border:1.5px solid;display:flex;align-items:center;gap:5px;padding:0 7px;cursor:pointer;overflow:hidden;white-space:nowrap}.bar-dot{width:9px;height:9px;border-radius:50%;background:white;border:2px solid;flex-shrink:0}.bar-label,.bar-pct{font-size:9px;font-weight:700;flex-shrink:0}.bar-pct{margin-left:auto}.bar button{background:none;border:none;cursor:pointer;font-size:10px;padding:0;color:inherit;flex-shrink:0}.legend{display:flex;gap:12px;margin-top:10px;flex-wrap:wrap}.legend div{display:flex;align-items:center;gap:5px;font-size:10px;color:#78716C}.legend span{width:9px;height:9px;border-radius:50%}
</style>
