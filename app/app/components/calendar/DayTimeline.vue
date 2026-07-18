<script setup lang="ts">
import { useTasksStore } from '~/stores/tasks'
import { parseEffortMinutes } from '~/utils/effort'
import type { Task } from '~/types'

const props = defineProps<{
  dateKey: string
  isToday: boolean
}>()

const tasksStore = useTasksStore()

const hours = Array.from({ length: 16 }, (_, i) => i + 7)
const draggingId = ref<string | null>(null)

const unscheduled = computed(() =>
  tasksStore.tasks.filter(task => !task.time && !task.done && !task.deferred),
)

const scheduled = computed(() =>
  tasksStore.tasks.filter(task => task.time && !task.done),
)

function effortWidthPct(aiEffort?: string): number {
  const mins = parseEffortMinutes(aiEffort)
  return Math.max(20, Math.min(100, (mins / 480) * 100))
}

function slotTasks(hr: number): Task[] {
  return scheduled.value.filter(
    task =>
      Number.parseInt(task.time?.split(':')[0] ?? '-1', 10) === hr &&
      (task.date === props.dateKey || (!task.date && props.isToday)),
  )
}

function isNowHour(hr: number): boolean {
  return props.isToday && new Date().getHours() === hr
}

async function assignTask(taskId: string, hr: number) {
  await tasksStore.updateTask(taskId, {
    time: `${String(hr).padStart(2, '0')}:00`,
    date: props.dateKey,
  })
  draggingId.value = null
}

async function clearTime(taskId: string) {
  await tasksStore.updateTask(taskId, { time: undefined })
}
</script>

<template>
  <div>
    <div v-if="unscheduled.length > 0" style="margin-bottom:10px">
      <div style="font-size:10px;font-weight:700;color:#A8A29E;margin-bottom:5px">
        未割当（ドラッグして追加）
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <div
          v-for="task in unscheduled"
          :key="task.id"
          draggable="true"
          :style="{
            padding: '5px 11px',
            background: draggingId === task.id ? '#FFE4C4' : 'white',
            border: 'none',
            borderRadius: '11px',
            fontSize: '11px',
            color: '#1C1917',
            cursor: 'grab',
            fontWeight: '600',
            boxShadow: '0 1px 6px rgba(28,25,23,.06)',
          }"
          @dragstart="draggingId = task.id"
          @dragend="draggingId = null"
        >
          {{ task.text }}
          <span v-if="task.aiEffort" style="color:#A8A29E;font-weight:400">
            ・{{ task.aiEffort }}
          </span>
        </div>
      </div>
    </div>

    <div style="font-size:10px;font-weight:700;color:#A8A29E;margin-bottom:3px">
      タイムライン
    </div>
    <div style="font-size:9px;color:#A8A29E;margin-bottom:6px">
      ※ バーの幅は工数（推定時間）を表しています
    </div>

    <div
      v-for="hr in hours"
      :key="hr"
      :style="{
        display: 'flex',
        minHeight: '36px',
        background: isNowHour(hr) ? 'rgba(239,68,68,.05)' : 'transparent',
        borderRadius: isNowHour(hr) ? '10px' : '0',
      }"
      @dragover.prevent
      @drop="draggingId && assignTask(draggingId, hr)"
    >
      <div
        :style="{
          width: '40px',
          fontSize: '10px',
          color: isNowHour(hr) ? '#DC2626' : '#A8A29E',
          padding: '8px 4px 0 0',
          textAlign: 'right',
          flexShrink: 0,
          fontWeight: isNowHour(hr) ? '700' : '400',
        }"
      >
        {{ hr }}:00
      </div>

      <div
        style="flex:1;padding:4px 0 4px 7px;display:flex;
          flex-direction:column;gap:2px"
      >
        <div
          v-for="task in slotTasks(hr)"
          :key="task.id"
          :style="{
            padding: '4px 8px',
            background: '#FFE4C4',
            borderLeft: '3px solid #EA580C',
            borderRadius: '0 8px 8px 0',
            fontSize: '11px',
            color: '#1C1917',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: effortWidthPct(task.aiEffort) + '%',
            boxSizing: 'border-box',
            gap: '6px',
          }"
        >
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
            {{ task.text }}
          </span>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0">
            <span
              v-if="task.aiEffort"
              style="font-size:9px;color:#0284C7;font-weight:600;white-space:nowrap"
            >
              ⏱{{ task.aiEffort }}
            </span>
            <button
              style="background:none;border:none;cursor:pointer;
                font-size:11px;color:#A8A29E;flex-shrink:0"
              type="button"
              @click="clearTime(task.id)"
            >
              ×
            </button>
          </div>
        </div>

        <button
          v-if="slotTasks(hr).length === 0"
          style="font-size:10px;color:transparent;padding:4px 0;
            width:100%;cursor:pointer;font-family:inherit;background:none;
            border:none;text-align:left"
          type="button"
          @mouseenter="($event.currentTarget as HTMLElement).style.color = '#A8A29E'"
          @mouseleave="($event.currentTarget as HTMLElement).style.color = 'transparent'"
        >
          + タスク追加
        </button>
      </div>
    </div>
  </div>
</template>
