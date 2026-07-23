<script setup lang="ts">
import AppPageHeader from '~/components/common/AppPageHeader.vue'
import GanttView from '~/components/gantt/GanttView.vue'
import GoalsView from '~/components/goals/GoalsView.vue'
import SkillsView from '~/components/skills/SkillsView.vue'
import TaskEditModal from '~/components/tasks/TaskEditModal.vue'
import TaskViewModal from '~/components/tasks/TaskViewModal.vue'
import { useGoalsStore } from '~/stores/goals'
import { useSkillsStore } from '~/stores/skills'
import { useTasksStore, type FilterType } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import { PRI_COL, PRI_LBL } from '~/constants/theme'
import type { Task, TaskStatus } from '~/types'

definePageMeta({ layout: 'app' })

type Segment = 'tasks' | 'goals' | 'schedule' | 'skills'
interface TaskSection { key: string, label: string, color: string, tasks: Task[] }
interface Particle { id: number, x: number, y: number, color: string, size: number, angle: number, dist: number }
interface GoalsViewApi { openCreate: (type?: 'short' | 'long') => void }

const goalsStore = useGoalsStore()
const skillsStore = useSkillsStore()
const tasksStore = useTasksStore()
const ui = useUiStore()

const seg = ref<Segment>('tasks')
const viewTaskId = ref<string | null>(null)
const editTaskId = ref<string | null>(null)
const showEditModal = ref(false)
const goalsViewRef = ref<GoalsViewApi | null>(null)

onMounted(async () => {
  await Promise.all([tasksStore.load(), goalsStore.load(), skillsStore.load()])
})

const selectedTask = computed(() => tasksStore.tasks.find(task => task.id === viewTaskId.value) ?? null)
const editingTask = computed(() => tasksStore.tasks.find(task => task.id === editTaskId.value) ?? null)

const FILTERS: Array<{ key: FilterType, label: string, color: string }> = [
  { key: 'all', label: 'すべて', color: '#78716C' },
  { key: 'todo', label: '未着手', color: '#A8A29E' },
  { key: 'in_progress', label: '進行中', color: '#EA580C' },
  { key: 'high', label: '高優先度', color: '#DC2626' },
  { key: 'done', label: '完了', color: '#15803D' },
]

const SEGS: Array<{ key: Segment, label: string }> = [
  { key: 'tasks', label: 'タスク' },
  { key: 'goals', label: '目標' },
  { key: 'schedule', label: 'スケジュール' },
  { key: 'skills', label: 'スキル' },
]

const taskSections = computed<TaskSection[]>(() => {
  const base = tasksStore.sortedTasks
  const sections: TaskSection[] = []
  const dated = base.filter(task => Boolean(task.deadline || task.date))
  const undated = base.filter(task => !task.deadline && !task.date)
  if (dated.length) sections.push({ key: 'dated', label: '期日・優先順', color: '#A8A29E', tasks: dated })
  if (undated.length) sections.push({ key: 'undated', label: '期日未設定', color: '#A8A29E', tasks: undated })
  if (tasksStore.filter === 'all' && tasksStore.deferredTasks.length) {
    sections.push({ key: 'deferred', label: '先送り中', color: '#B45309', tasks: tasksStore.deferredTasks })
  }
  return sections
})

function taskGoal(task: Task) {
  return goalsStore.goals.find(goal => goal.id === task.goalId)
}

function statusLabel(status: TaskStatus): string {
  if (status === 'done') return '完了'
  if (status === 'in_progress') return '進行中'
  return '未着手'
}

function statusColor(status: TaskStatus): string {
  if (status === 'done') return '#15803D'
  if (status === 'in_progress') return '#EA580C'
  return '#78716C'
}

function statusBackground(status: TaskStatus): string {
  if (status === 'done') return '#BBF7D0'
  if (status === 'in_progress') return '#FFE4C4'
  return 'rgba(91,95,239,.08)'
}

function leftColor(task: Task): string {
  if (task.done) return '#15803D'
  if (task.status === 'in_progress') return '#EA580C'
  if (task.pri <= 2) return '#DC2626'
  return 'rgba(234,88,12,.28)'
}

async function changeStatus(task: Task, event: Event) {
  const target = event.target instanceof HTMLSelectElement ? event.target : null
  const status = target?.value
  if (status !== 'todo' && status !== 'in_progress' && status !== 'done') return
  await tasksStore.setStatus(task.id, status)
}

function openTask(task: Task) {
  if (suppressClickId.value === task.id) return
  viewTaskId.value = task.id
}

function openEdit(task: Task | null) {
  editTaskId.value = task?.id ?? null
  showEditModal.value = true
}

const particles = ref<Particle[]>([])
const PARTICLE_COLORS = ['#EA580C', '#EAB308', '#15803D', '#0284C7', '#DC2626', '#FFFFFF'] as const
let particleId = 0

function burst(x: number, y: number) {
  const created: Particle[] = Array.from({ length: 16 }, (_, i) => ({
    id: particleId++, x, y,
    color: PARTICLE_COLORS[i % PARTICLE_COLORS.length] ?? '#EA580C',
    size: 4 + Math.random() * 5,
    angle: (360 * i) / 16 + Math.random() * 20,
    dist: 36 + Math.random() * 46,
  }))
  particles.value.push(...created)
  setTimeout(() => {
    const ids = new Set(created.map(item => item.id))
    particles.value = particles.value.filter(item => !ids.has(item.id))
  }, 900)
}

function particleStyle(item: Particle): Record<string, string> {
  return {
    left: `${item.x}px`, top: `${item.y}px`, width: `${item.size}px`, height: `${item.size}px`, background: item.color,
    '--dx': `${Math.cos(item.angle * Math.PI / 180) * item.dist}px`,
    '--dy': `${Math.sin(item.angle * Math.PI / 180) * item.dist}px`,
  }
}

async function completeTask(id: string, x?: number, y?: number) {
  const task = tasksStore.tasks.find(item => item.id === id)
  if (!task || task.done) return
  await tasksStore.completeTask(id)
  if (x !== undefined && y !== undefined) burst(x, y)
  ui.showToast(`「${task.text}」完了！`)
  viewTaskId.value = null
}

function completeFromButton(id: string, event: MouseEvent) {
  const el = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const rect = el?.getBoundingClientRect()
  completeTask(id, rect ? rect.left + rect.width / 2 : undefined, rect ? rect.top + rect.height / 2 : undefined)
}

const swipingId = ref<string | null>(null)
const touchStartX = ref(0)
const swipeOffset = ref(0)
const suppressClickId = ref<string | null>(null)

function touchStart(event: TouchEvent, id: string) {
  const touch = event.touches[0]
  if (!touch) return
  swipingId.value = id
  touchStartX.value = touch.clientX
  swipeOffset.value = 0
}

function touchMove(event: TouchEvent, id: string) {
  const touch = event.touches[0]
  if (!touch || swipingId.value !== id) return
  swipeOffset.value = Math.max(-82, Math.min(0, touch.clientX - touchStartX.value))
}

function touchEnd(event: TouchEvent, task: Task) {
  const touch = event.changedTouches[0]
  const shouldComplete = Boolean(touch && touch.clientX - touchStartX.value < -80)
  swipingId.value = null
  swipeOffset.value = 0
  if (!touch || !shouldComplete) return
  suppressClickId.value = task.id
  completeTask(task.id, touch.clientX, touch.clientY)
  setTimeout(() => { suppressClickId.value = null }, 350)
}

async function resetRoutines() {
  await tasksStore.resetRoutines()
  ui.showToast('ルーティンをリセットしました')
}
</script>

<template>
  <div class="page">
    <AppPageHeader title="タスク">
      <template #right>
        <button class="header-action" type="button" aria-label="ルーティンをリセット" @click="resetRoutines">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="1.8" stroke-linecap="round"><path d="M1 4v6h6M23 20v-6h-6" /><path d="M20.49 9A9 9 0 005.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 013.51 15" /></svg>
        </button>
      </template>
    </AppPageHeader>

    <div class="segments">
      <button v-for="item in SEGS" :key="item.key" :class="{ active: seg === item.key }" type="button" @click="seg = item.key">{{ item.label }}</button>
    </div>

    <div v-if="seg === 'tasks'" class="scroll tasks-scroll">
      <div class="search"><span>⌕</span><input v-model="tasksStore.search" placeholder="タスクを検索..."></div>
      <div class="filters">
        <button
          v-for="item in FILTERS"
          :key="item.key"
          :style="{
            background: tasksStore.filter === item.key ? item.color : '#FFE4C4',
            color: tasksStore.filter === item.key ? 'white' : item.color,
          }"
          type="button"
          @click="tasksStore.filter = item.key"
        >
          {{ item.label }}
          <span :style="{ background: tasksStore.filter === item.key ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.6)' }">{{ tasksStore.counts[item.key] }}</span>
        </button>
      </div>

      <template v-for="section in taskSections" :key="section.key">
        <div class="section-label" :style="{ color: section.color }">{{ section.label }}</div>
        <div
          v-for="task in section.tasks"
          :key="task.id"
          class="swipe-wrap"
          @touchstart="touchStart($event, task.id)"
          @touchmove="touchMove($event, task.id)"
          @touchend="touchEnd($event, task)"
        >
          <div class="swipe-done">✓ 完了</div>
          <div
            class="task-row"
            :style="{
              borderLeftColor: leftColor(task),
              transform: swipingId === task.id ? `translateX(${swipeOffset}px)` : 'translateX(0)',
              transition: swipingId === task.id ? 'none' : 'transform .18s',
            }"
            @click="openTask(task)"
          >
            <button
              class="check"
              :class="{ done: task.done, progress: task.status === 'in_progress' && !task.done }"
              type="button"
              @click.stop="completeFromButton(task.id, $event)"
            >
              <span v-if="task.done">✓</span><span v-else-if="task.status === 'in_progress'" class="inner-dot" />
            </button>
            <div class="task-body">
              <div class="task-name" :class="{ done: task.done }"><span v-if="task.routine" class="routine-icon">◷</span>{{ task.text }}</div>
              <div class="badges">
                <select
                  :value="task.status"
                  :style="{ color: statusColor(task.status), background: statusBackground(task.status) }"
                  @click.stop
                  @change="changeStatus(task, $event)"
                >
                  <option value="todo">未着手</option><option value="in_progress">進行中</option><option value="done">完了</option>
                </select>
                <span v-if="taskGoal(task)" class="goal-badge">🎯{{ taskGoal(task)?.title }}</span>
                <span v-if="task.aiEffort" class="effort-badge">⏱{{ task.aiEffort }}</span>
                <span v-if="task.date" class="date-badge">📅{{ task.date }}{{ task.time ? ` ${task.time}` : '' }}</span>
                <span v-if="task.deadline" class="deadline-badge">🔴{{ task.deadline }}</span>
                <span v-if="task.pri <= 2 && !task.done" class="priority-badge" :style="{ color: PRI_COL[task.pri - 1], background: `${PRI_COL[task.pri - 1]}14` }">{{ PRI_LBL[task.pri - 1] }}</span>
                <span v-if="task.deferred" class="deferred-badge">先送り</span>
              </div>
            </div>
            <span class="chevron">›</span>
          </div>
        </div>
      </template>

      <div v-if="taskSections.length === 0" class="empty">
        {{ tasksStore.filter === 'done' ? '完了したタスクはありません 🎉' : 'タスクなし 🎉' }}
      </div>
      <div class="swipe-hint">← スワイプで完了</div>
    </div>

    <div v-else-if="seg === 'goals'" class="scroll tab-scroll"><GoalsView ref="goalsViewRef" /></div>
    <div v-else-if="seg === 'schedule'" class="scroll tab-scroll"><GanttView @open-task="openTask" /></div>
    <div v-else class="scroll tab-scroll"><SkillsView /></div>

    <button v-if="seg === 'tasks'" class="fab" type="button" aria-label="タスクを追加" @click="openEdit(null)">＋</button>
    <button v-else-if="seg === 'goals'" class="fab" type="button" aria-label="目標を追加" @click="goalsViewRef?.openCreate()">＋</button>

    <div v-for="item in particles" :key="item.id" class="particle" :style="particleStyle(item)" />

    <Teleport to="body">
      <TaskViewModal
        v-if="selectedTask && !showEditModal"
        :task="selectedTask"
        @close="viewTaskId = null"
        @edit="openEdit(selectedTask)"
        @complete="completeTask"
      />
      <TaskEditModal
        v-if="showEditModal"
        :task="editingTask"
        @close="showEditModal = false; editTaskId = null"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.page{display:flex;flex-direction:column;height:100%;background:#FFF8F0;position:relative;overflow:hidden}.header-action{width:32px;height:32px;border-radius:11px;border:none;background:#FFE4C4;cursor:pointer;display:flex;align-items:center;justify-content:center}.segments{display:flex;background:#FFE4C4;border-radius:12px;padding:3px;margin:10px 14px 0;gap:2px;flex-shrink:0}.segments button{flex:1;padding:7px 0;font-size:12px;border:none;background:transparent;border-radius:9px;cursor:pointer;color:#A8A29E;font-weight:400;font-family:inherit}.segments button.active{background:white;color:#EA580C;font-weight:700;box-shadow:0 2px 6px rgba(91,95,239,.15)}.scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}.tasks-scroll{padding:10px 14px 100px}.tab-scroll{padding:10px 14px 100px}.search{display:flex;align-items:center;gap:8px;margin-bottom:9px;background:#FFE4C4;border-radius:24px;padding:7px 14px;color:#A8A29E}.search input{flex:1;background:transparent;border:none;outline:none;font-size:12px;color:#1C1917;font-family:inherit}.filters{display:flex;gap:6px;margin-bottom:12px;overflow-x:auto;padding-bottom:2px}.filters button{display:flex;align-items:center;gap:5px;padding:5px 12px;border-radius:20px;border:none;cursor:pointer;font-family:inherit;flex-shrink:0;font-size:11px;font-weight:600}.filters span{font-size:10px;padding:0 6px;border-radius:8px;font-weight:700}.section-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin:12px 0 6px}.section-label:first-of-type{margin-top:0}.swipe-wrap{position:relative;overflow:hidden;margin-bottom:8px;border-radius:16px}.swipe-done{position:absolute;right:0;top:0;bottom:0;width:82px;background:#15803D;display:flex;align-items:center;justify-content:center;color:white;font-size:12px;font-weight:700}.task-row{display:flex;align-items:center;gap:10px;padding:13px 14px;background:white;box-shadow:0 2px 14px rgba(28,25,23,.07);border-left:3.5px solid;border-radius:16px;cursor:pointer;position:relative;z-index:1}.check{width:20px;height:20px;border-radius:50%;border:2px solid rgba(234,88,12,.28);background:transparent;flex-shrink:0;display:flex;align-items:center;justify-content:center;cursor:pointer;color:white;font-size:11px;padding:0}.check.progress{border-color:#EA580C}.check.done{border-color:#15803D;background:#15803D}.inner-dot{width:7px;height:7px;border-radius:50%;background:#EA580C}.task-body{flex:1;min-width:0}.task-name{font-size:13px;font-weight:600;color:#1C1917;margin-bottom:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.task-name.done{color:#A8A29E;text-decoration:line-through}.routine-icon{color:#0284C7;margin-right:5px}.badges{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.badges select{padding:2px 7px;border-radius:10px;font-size:10px;border:none;font-family:inherit;font-weight:600;max-width:78px}.badges span{font-size:9px;border-radius:7px;white-space:nowrap}.goal-badge{padding:2px 8px;background:#FFE4C4;color:#EA580C;font-weight:600;max-width:100px;overflow:hidden;text-overflow:ellipsis}.effort-badge{color:#0284C7;background:#BAE6FD;padding:2px 7px;font-weight:600}.date-badge{color:#A8A29E}.deadline-badge{color:#DC2626}.priority-badge{padding:2px 7px;font-weight:700}.deferred-badge{padding:2px 7px;background:#FDE68A;color:#B45309;font-weight:700}.chevron{font-size:18px;color:#A8A29E}.empty{text-align:center;padding:34px 0;font-size:13px;color:#A8A29E}.swipe-hint{font-size:10px;color:#A8A29E;text-align:center;margin-top:10px}.fab{position:absolute;bottom:10px;right:14px;width:50px;height:50px;border-radius:50%;background:linear-gradient(135deg,#F97316,#EAB308);border:none;color:white;cursor:pointer;font-size:25px;display:flex;align-items:center;justify-content:center;z-index:30;box-shadow:0 8px 22px rgba(234,88,12,.4)}.particle{position:fixed;border-radius:50%;pointer-events:none;z-index:9998;animation:particle-burst .8s ease-out forwards}@keyframes particle-burst{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(0);opacity:0}}
</style>
