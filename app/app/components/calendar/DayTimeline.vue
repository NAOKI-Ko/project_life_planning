<script setup lang="ts">
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import { parseEffortMinutes } from '~/utils/effort'
import type { Task } from '~/types'

const props = defineProps<{ dateKey: string, isToday: boolean }>()
const tasksStore = useTasksStore()
const ui = useUiStore()
const hours = Array.from({ length: 16 }, (_, index) => index + 7)
const draggingId = ref<string | null>(null)

const STATIC_SCHEDULE = [
  { id: 'meeting', time: '09:00', title: 'チームミーティング', color: '#EA580C' },
  { id: 'lunch', time: '12:00', title: 'ランチ', color: '#15803D' },
  { id: 'review', time: '15:00', title: '資料レビュー', color: '#B45309' },
] as const

const unscheduled = computed(() => tasksStore.tasks.filter(task => !task.time && !task.done && !task.deferred))
const scheduled = computed(() => tasksStore.tasks.filter(task => task.time && !task.done))
function effortWidth(value?: string): number { return Math.min(100, Math.max(30, Math.round(parseEffortMinutes(value) / 180 * 100))) }
function slotTasks(hour: number): Task[] {
  return scheduled.value.filter(task => Number.parseInt(task.time?.split(':')[0] ?? '-1', 10) === hour && (task.date === props.dateKey || (!task.date && props.isToday)))
}
function slotSchedule(hour: number) { return STATIC_SCHEDULE.filter(item => Number.parseInt(item.time.split(':')[0] ?? '-1', 10) === hour) }
function isCurrentHour(hour: number): boolean { return props.isToday && new Date().getHours() === hour }
async function assign(taskId: string, hour: number) {
  await tasksStore.updateTask(taskId, { time: `${String(hour).padStart(2, '0')}:00`, date: props.dateKey })
  draggingId.value = null
}
async function clearTime(taskId: string) { await tasksStore.updateTask(taskId, { time: undefined }) }

const createOpen = ref(false)
const createText = ref('')
const createTime = ref('')
function openCreate(hour?: number) {
  createText.value = ''
  createTime.value = hour === undefined ? '' : `${String(hour).padStart(2, '0')}:00`
  createOpen.value = true
}
defineExpose({ openCreate })
async function createTask() {
  if (!createText.value.trim()) return
  const created = await tasksStore.addTask({
    text: createText.value.trim(), pri: 3, date: props.dateKey,
    time: createTime.value || undefined, deadline: undefined,
    goalId: null, msId: null, done: false, routine: false,
    status: 'todo', deferred: false,
  })
  createOpen.value = false
  ui.showToast(`「${created.text}」を追加しました`)
}
</script>

<template>
  <div>
    <div v-if="unscheduled.length" class="unscheduled">
      <div class="caption">未割当（ドラッグして追加）</div>
      <div class="chips"><div v-for="task in unscheduled" :key="task.id" draggable="true" :class="{ dragging: draggingId === task.id }" @dragstart="draggingId = task.id" @dragend="draggingId = null">{{ task.text }}<span v-if="task.aiEffort"> ・{{ task.aiEffort }}</span></div></div>
    </div>
    <div class="caption">タイムライン</div><div class="note">※ バーの幅は工数（推定時間）を表しています</div>
    <div v-for="hour in hours" :key="hour" class="hour-row" :class="{ current: isCurrentHour(hour) }" @dragover.prevent @drop="draggingId && assign(draggingId, hour)">
      <div class="hour" :class="{ current: isCurrentHour(hour) }">{{ hour }}:00</div>
      <div class="slot">
        <div v-for="item in slotSchedule(hour)" :key="item.id" class="schedule" :style="{ background: `${item.color}14`, borderLeftColor: item.color }">{{ item.title }}</div>
        <div v-for="task in slotTasks(hour)" :key="task.id" class="task" :style="{ width: `${effortWidth(task.aiEffort)}%` }"><span>{{ task.text }}</span><div><b v-if="task.aiEffort">⏱{{ task.aiEffort }}</b><button type="button" @click="clearTime(task.id)">×</button></div></div>
        <button v-if="!slotSchedule(hour).length && !slotTasks(hour).length" class="add-slot" type="button" @click="openCreate(hour)">+ タスク追加</button>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="createOpen" class="overlay" @click.self="createOpen = false">
        <div class="sheet"><div class="handle" /><div class="title">{{ dateKey }} のタスクを追加</div><input v-model="createText" autofocus placeholder="タスク名"><input v-model="createTime" type="time"><div class="actions"><button type="button" @click="createOpen = false">キャンセル</button><button type="button" :disabled="!createText.trim()" @click="createTask">追加</button></div></div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.unscheduled{margin-bottom:10px}.caption{font-size:10px;font-weight:700;color:#A8A29E;margin-bottom:5px}.chips{display:flex;gap:5px;flex-wrap:wrap}.chips>div{padding:5px 11px;background:white;border-radius:11px;font-size:11px;color:#1C1917;cursor:grab;font-weight:600;box-shadow:0 1px 6px rgba(28,25,23,.06)}.chips>div.dragging{background:#FFE4C4}.chips span{color:#A8A29E;font-weight:400}.note{font-size:9px;color:#A8A29E;margin-bottom:6px}.hour-row{display:flex;min-height:36px}.hour-row.current{background:rgba(239,68,68,.05);border-radius:10px}.hour{width:40px;font-size:10px;color:#A8A29E;padding:8px 4px 0 0;text-align:right;flex-shrink:0}.hour.current{color:#DC2626;font-weight:700}.slot{flex:1;padding:4px 0 4px 7px;display:flex;flex-direction:column;gap:2px}.schedule,.task{padding:4px 8px;border-left:3px solid;border-radius:0 8px 8px 0;font-size:11px;color:#1C1917;font-weight:600;box-sizing:border-box}.schedule{width:60%}.task{background:#FFE4C4;border-left-color:#EA580C;display:flex;align-items:center;justify-content:space-between;gap:6px}.task>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.task>div{display:flex;align-items:center;gap:4px;flex-shrink:0}.task b{font-size:9px;color:#0284C7;white-space:nowrap}.task button{background:none;border:none;cursor:pointer;font-size:11px;color:#A8A29E}.add-slot{background:none;border:none;cursor:pointer;font-size:10px;color:transparent;text-align:left;padding:4px 0;width:100%;font-family:inherit}.add-slot:hover,.add-slot:focus-visible{color:#A8A29E}.overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:260;display:flex;align-items:flex-end;justify-content:center}.sheet{width:100%;max-width:430px;background:white;border-radius:24px 24px 0 0;padding:18px 18px 32px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 16px}.title{font-size:15px;font-weight:700;color:#1C1917;margin-bottom:14px}.sheet input{width:100%;padding:10px 12px;border:none;background:#FFF3E0;border-radius:11px;font-size:13px;font-family:inherit;box-sizing:border-box;margin-bottom:10px}.actions{display:flex;gap:8px;margin-top:6px}.actions button{flex:1;padding:11px;border:none;border-radius:12px;background:#FFE4C4;color:#78716C;font-family:inherit}.actions button:last-child{background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.actions button:disabled{background:rgba(91,95,239,.15);color:rgba(91,95,239,.4)}
</style>
