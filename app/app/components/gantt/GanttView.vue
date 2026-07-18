<script setup lang="ts">
import { useGoalsStore } from '~/stores/goals'
import { useTasksStore } from '~/stores/tasks'
import { todayStr, fromDateStr, toDateStr } from '~/utils/date'
import { parseEffortMinutes } from '~/utils/effort'
import type { Task } from '~/types'

const tasksStore = useTasksStore()
const goalsStore = useGoalsStore()

type Zoom = 'day' | 'month' | 'year'

interface ZoomOption {
  key: Zoom
  label: string
}

interface GanttGroup {
  goalId: string | null
  label: string
  tasks: Task[]
}

const zoom = ref<Zoom>('month')

const ZOOM_OPTIONS: ZoomOption[] = [
  { key: 'day', label: '日' },
  { key: 'month', label: '月' },
  { key: 'year', label: '年' },
]

const DAY_W: Record<Zoom, number> = { day: 30, month: 6, year: 1.2 }
const RANGE: Record<Zoom, number> = { day: 15, month: 75, year: 180 }
const PRI_COL: Record<Task['pri'], string> = {
  1: '#DC2626',
  2: '#EA580C',
  3: '#CA8A04',
  4: '#16A34A',
  5: '#78716C',
}

const today = todayStr()
const ROW_H = 36
const LABEL_W = 90

const dates = computed(() => {
  const range = RANGE[zoom.value]
  const base = fromDateStr(today)
  return Array.from({ length: range * 2 + 1 }, (_, i) => {
    const d = new Date(base)
    d.setDate(d.getDate() - range + i)
    return toDateStr(d)
  })
})

const dayW = computed(() => DAY_W[zoom.value])
const totalW = computed(() => dates.value.length * dayW.value)

function dateToX(dateStr: string): number {
  const idx = dates.value.indexOf(dateStr)
  if (idx !== -1) return idx * dayW.value

  const firstDate = dates.value[0]
  if (!firstDate) return 0

  const base = fromDateStr(firstDate)
  const target = fromDateStr(dateStr)
  const diff = Math.round(
    (target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24),
  )
  return diff * dayW.value
}

const todayX = computed(() => dateToX(today))

function shouldShowLabel(dateStr: string, i: number): boolean {
  if (zoom.value === 'day') return true
  if (zoom.value === 'month') return i % 7 === 0 || dateStr === today
  return i % 30 === 0 || dateStr === today
}

function dateLabel(dateStr: string): string {
  const d = fromDateStr(dateStr)
  if (zoom.value === 'year') return `${d.getFullYear()}/${d.getMonth() + 1}`
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function taskBarW(task: { aiEffort?: string }): number {
  const minutes = parseEffortMinutes(task.aiEffort)
  const days = Math.max(1, Math.ceil(minutes / 480))
  return days * dayW.value
}

function taskColor(task: Task): string {
  return task.done ? '#16A34A' : PRI_COL[task.pri]
}

const groupedGoals = computed<GanttGroup[]>(() => {
  const groups: GanttGroup[] = []

  for (const goal of goalsStore.goals) {
    const tasks = tasksStore.tasks.filter(
      task => task.goalId === goal.id && Boolean(task.date),
    )
    if (tasks.length > 0) {
      groups.push({ goalId: goal.id, label: goal.title, tasks })
    }
  }

  const noGoalTasks = tasksStore.tasks.filter(task => !task.goalId && Boolean(task.date))
  if (noGoalTasks.length > 0) {
    groups.push({ goalId: null, label: 'その他', tasks: noGoalTasks })
  }

  return groups
})

const scrollRef = ref<HTMLElement | null>(null)

function scrollToToday() {
  if (!scrollRef.value) return
  const center = todayX.value - scrollRef.value.clientWidth / 2
  scrollRef.value.scrollLeft = Math.max(0, center)
}

onMounted(() => {
  nextTick(scrollToToday)
})

watch(zoom, () => {
  nextTick(scrollToToday)
})
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%;background:#FAFAF9">
    <div
      style="display:flex;gap:6px;padding:12px 16px;
        background:white;border-bottom:1px solid #F5F5F4;flex-shrink:0"
    >
      <button
        v-for="item in ZOOM_OPTIONS"
        :key="item.key"
        :style="{
          padding: '6px 16px',
          borderRadius: '20px',
          border: 'none',
          background: zoom === item.key
            ? 'linear-gradient(135deg,#F97316,#EAB308)'
            : '#F5F5F4',
          color: zoom === item.key ? 'white' : '#78716C',
          fontSize: '13px',
          fontWeight: '700',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }"
        type="button"
        @click="zoom = item.key"
      >
        {{ item.label }}
      </button>
      <div style="flex:1" />
      <span style="font-size:12px;color:#A8A29E;align-self:center">
        {{ today }}
      </span>
    </div>

    <div style="flex:1;overflow:hidden;display:flex">
      <div
        :style="{
          width: LABEL_W + 'px',
          flexShrink: 0,
          borderRight: '1px solid #F5F5F4',
          background: 'white',
          overflowY: 'hidden',
        }"
      >
        <div
          :style="{
            height: ROW_H + 'px',
            borderBottom: '1px solid #F5F5F4',
            display: 'flex',
            alignItems: 'center',
            padding: '0 10px',
          }"
        >
          <span style="font-size:11px;color:#A8A29E;font-weight:600">
            目標 / タスク
          </span>
        </div>

        <template v-for="group in groupedGoals" :key="group.goalId ?? 'none'">
          <div
            :style="{
              height: ROW_H + 'px',
              display: 'flex',
              alignItems: 'center',
              padding: '0 10px',
              background: '#FAFAF9',
              borderBottom: '1px solid #F5F5F4',
            }"
          >
            <span
              style="font-size:11px;font-weight:700;color:#EA580C;
                white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
            >
              {{ group.label }}
            </span>
          </div>

          <div
            v-for="task in group.tasks"
            :key="task.id"
            :style="{
              height: ROW_H + 'px',
              display: 'flex',
              alignItems: 'center',
              padding: '0 10px 0 16px',
              borderBottom: '1px solid #F5F5F4',
            }"
          >
            <span
              style="font-size:11px;color:#78716C;
                white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
            >
              {{ task.text }}
            </span>
          </div>
        </template>

        <div
          v-if="groupedGoals.length === 0"
          style="padding:20px 10px;font-size:12px;color:#A8A29E;text-align:center"
        >
          日付付きタスクがありません
        </div>
      </div>

      <div
        ref="scrollRef"
        style="flex:1;overflow-x:auto;overflow-y:hidden;position:relative;background:white"
      >
        <div
          :style="{
            width: totalW + 'px',
            position: 'relative',
            minHeight: '100%',
          }"
        >
          <div
            :style="{
              height: ROW_H + 'px',
              display: 'flex',
              position: 'sticky',
              top: 0,
              background: 'white',
              borderBottom: '1px solid #F5F5F4',
              zIndex: 10,
            }"
          >
            <div
              v-for="(date, i) in dates"
              :key="date"
              :style="{
                width: dayW + 'px',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRight: date === today
                  ? '2px solid #EA580C'
                  : '1px solid #F5F5F4',
                background: date === today ? '#FFF3E0' : 'transparent',
              }"
            >
              <span
                v-if="shouldShowLabel(date, i)"
                :style="{
                  fontSize: '9px',
                  color: date === today ? '#EA580C' : '#A8A29E',
                  fontWeight: date === today ? '700' : '400',
                  whiteSpace: 'nowrap',
                }"
              >
                {{ dateLabel(date) }}
              </span>
            </div>
          </div>

          <div
            :style="{
              position: 'absolute',
              top: ROW_H + 'px',
              left: todayX + dayW / 2 + 'px',
              width: '2px',
              bottom: 0,
              background: 'rgba(234,88,12,.3)',
              pointerEvents: 'none',
              zIndex: 5,
            }"
          />

          <template v-for="group in groupedGoals" :key="group.goalId ?? 'none'">
            <div
              :style="{
                height: ROW_H + 'px',
                background: '#FAFAF9',
                borderBottom: '1px solid #F5F5F4',
                position: 'relative',
              }"
            />

            <div
              v-for="task in group.tasks"
              :key="task.id"
              :style="{
                height: ROW_H + 'px',
                borderBottom: '1px solid #F5F5F4',
                position: 'relative',
              }"
            >
              <div
                v-if="task.date"
                :style="{
                  position: 'absolute',
                  left: dateToX(task.date) + 'px',
                  top: '6px',
                  height: ROW_H - 12 + 'px',
                  width: taskBarW(task) + 'px',
                  borderRadius: '6px',
                  background: taskColor(task),
                  opacity: task.done ? 0.5 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 6px',
                  overflow: 'hidden',
                  minWidth: dayW + 'px',
                  boxSizing: 'border-box',
                }"
                :title="task.text"
              >
                <span
                  style="font-size:9px;color:white;font-weight:600;
                    white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
                >
                  {{ task.text }}
                </span>
              </div>

              <div
                v-if="task.deadline"
                :style="{
                  position: 'absolute',
                  left: dateToX(task.deadline) + 'px',
                  top: '2px',
                  bottom: '2px',
                  width: '2px',
                  background: '#DC2626',
                  borderRadius: '1px',
                  zIndex: 4,
                }"
                title="締切"
              />
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
