<script setup lang="ts">
import GanttView from '~/components/gantt/GanttView.vue'
import GoalsView from '~/components/goals/GoalsView.vue'
import SkillsView from '~/components/skills/SkillsView.vue'
import TaskEditModal from '~/components/tasks/TaskEditModal.vue'
import { useGoalsStore } from '~/stores/goals'
import { useSkillsStore } from '~/stores/skills'
import { useTasksStore, type FilterType } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import type { Task, TaskStatus } from '~/types'

definePageMeta({ layout: 'app' })

const goalsStore = useGoalsStore()
const skillsStore = useSkillsStore()
const tasksStore = useTasksStore()
const ui = useUiStore()
const editingTask = ref<Task | null>(null)
const showModal = ref(false)

onMounted(async () => {
  await Promise.all([
    tasksStore.load(),
    goalsStore.load(),
    skillsStore.load(),
  ])
})

const seg = ref<'tasks' | 'goals' | 'schedule' | 'skills'>('tasks')

const FILTERS: Array<{ key: FilterType, label: string }> = [
  { key: 'all', label: 'すべて' },
  { key: 'todo', label: '未着手' },
  { key: 'in_progress', label: '進行中' },
  { key: 'high', label: '高優先度' },
  { key: 'done', label: '完了' },
]

const SEGS: Array<{ key: typeof seg.value, label: string }> = [
  { key: 'tasks', label: 'タスク' },
  { key: 'goals', label: '目標' },
  { key: 'schedule', label: 'スケジュール' },
  { key: 'skills', label: 'スキル' },
]

const PRI_COL = ['#DC2626', '#B45309', '#EA580C', '#15803D', '#A8A29E'] as const
const PRI_LBL = ['最高', '高', '中', '低', 'その他'] as const

interface Particle {
  id: number
  x: number
  y: number
  color: string
  size: number
  angle: number
  dist: number
}

const particles = ref<Particle[]>([])
let pId = 0
const COLORS = ['#F97316', '#EAB308', '#EA580C', '#16A34A', '#3B82F6', '#8B5CF6'] as const

function particleStyle(particle: Particle): Record<string, string> {
  return {
    position: 'fixed',
    left: `${particle.x}px`,
    top: `${particle.y}px`,
    width: `${particle.size}px`,
    height: `${particle.size}px`,
    borderRadius: '50%',
    background: particle.color,
    pointerEvents: 'none',
    zIndex: '9998',
    animation: 'particle-fly 900ms ease-out forwards',
    '--dx': `${Math.cos((particle.angle * Math.PI) / 180) * particle.dist}px`,
    '--dy': `${Math.sin((particle.angle * Math.PI) / 180) * particle.dist}px`,
  }
}

function burst(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const newParticles: Particle[] = Array.from({ length: 16 }, () => ({
    id: pId++,
    x: cx,
    y: cy,
    color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#F97316',
    size: 4 + Math.random() * 4,
    angle: Math.random() * 360,
    dist: 40 + Math.random() * 40,
  }))
  particles.value.push(...newParticles)
  setTimeout(() => {
    const ids = new Set(newParticles.map(particle => particle.id))
    particles.value = particles.value.filter(particle => !ids.has(particle.id))
  }, 900)
}

const swipingId = ref<string | null>(null)
const swipeX = ref(0)
const startX = ref(0)
const completing = ref<Set<string>>(new Set())

function eventTargetElement(event: Event): HTMLElement | null {
  return event.currentTarget instanceof HTMLElement ? event.currentTarget : null
}

function onTouchStart(event: TouchEvent, id: string) {
  const firstTouch = event.touches[0]
  if (!firstTouch || completing.value.has(id)) return
  swipingId.value = id
  startX.value = firstTouch.clientX
  swipeX.value = 0
}

async function onTouchMove(event: TouchEvent, id: string) {
  const firstTouch = event.touches[0]
  const row = eventTargetElement(event)
  if (!firstTouch || !row || swipingId.value !== id || completing.value.has(id)) return

  const dx = firstTouch.clientX - startX.value
  swipeX.value = Math.min(0, dx)

  if (dx < -80) {
    completing.value.add(id)
    swipingId.value = null
    swipeX.value = 0
    burst(row)
    await tasksStore.completeTask(id)
    ui.showToast('✅ 完了！')
    completing.value.delete(id)
  }
}

function onTouchEnd() {
  swipingId.value = null
  swipeX.value = 0
}

async function completeByButton(id: string, event: MouseEvent) {
  const row = eventTargetElement(event)
  if (row) burst(row)
  await tasksStore.completeTask(id)
  ui.showToast('✅ 完了！')
}

function rowTranslate(id: string) {
  if (swipingId.value === id) return `translateX(${swipeX.value}px)`
  return 'translateX(0)'
}

function priColor(pri: Task['pri']) {
  return PRI_COL[pri - 1] ?? '#A8A29E'
}

function priLabel(pri: Task['pri']) {
  return PRI_LBL[pri - 1] ?? 'その他'
}

function statusLabel(status: TaskStatus) {
  if (status === 'done') return '完了'
  if (status === 'in_progress') return '進行中'
  return '未着手'
}

function statusBg(status: TaskStatus) {
  if (status === 'done') return '#BBF7D0'
  if (status === 'in_progress') return '#FDE68A'
  return 'rgba(234,88,12,.1)'
}

function statusColor(status: TaskStatus) {
  if (status === 'done') return '#15803D'
  if (status === 'in_progress') return '#B45309'
  return '#EA580C'
}

async function cycleStatus(task: Task) {
  const next: Record<TaskStatus, TaskStatus> = {
    todo: 'in_progress',
    in_progress: 'done',
    done: 'todo',
  }
  await tasksStore.updateTask(task.id, { status: next[task.status] })
}

async function handleResetRoutines() {
  await tasksStore.resetRoutines()
  ui.showToast('🔄 ルーティンをリセットしました')
}

async function deferTask(id: string) {
  await tasksStore.updateTask(id, { deferred: true })
  ui.showToast('先送りにしました')
}

function openCreateModal() {
  editingTask.value = null
  showModal.value = true
}

function openEditModal(task: Task) {
  editingTask.value = task
  showModal.value = true
}
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%;background:#FFF8F0">
    <div
      v-for="particle in particles"
      :key="particle.id"
      :style="particleStyle(particle)"
    />

    <div
      style="display:flex;align-items:center;justify-content:flex-end;
        padding:8px 14px 0;flex-shrink:0"
    >
      <button
        style="font-size:11px;color:#EA580C;background:#FFE4C4;
          border:none;border-radius:9px;padding:5px 12px;
          cursor:pointer;font-family:inherit;font-weight:700"
        type="button"
        @click="handleResetRoutines"
      >
        🔄 ルーティンリセット
      </button>
    </div>

    <div
      style="display:flex;background:#FFE4C4;border-radius:12px;
        padding:3px;gap:2px;flex-shrink:0;margin:10px 14px 0"
    >
      <button
        v-for="item in SEGS"
        :key="item.key"
        :style="{
          flex: 1,
          padding: '7px 0',
          fontSize: '11px',
          border: 'none',
          borderRadius: '9px',
          background: seg === item.key ? 'white' : 'transparent',
          color: seg === item.key ? '#EA580C' : '#A8A29E',
          fontWeight: seg === item.key ? '700' : '400',
          cursor: 'pointer',
          fontFamily: 'inherit',
          boxShadow: seg === item.key ? '0 2px 6px rgba(91,95,239,.15)' : 'none',
        }"
        type="button"
        @click="seg = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <div
      v-if="seg === 'tasks'"
      style="flex:1;overflow-y:auto;display:flex;flex-direction:column"
    >
      <div style="padding:12px 16px 8px;background:white;flex-shrink:0">
        <input
          v-model="tasksStore.search"
          placeholder="🔍 タスクを検索..."
          :style="{
            width: '100%',
            padding: '10px 14px',
            borderRadius: '12px',
            border: 'none',
            background: '#F5F5F4',
            fontSize: '13px',
            fontFamily: 'inherit',
            outline: 'none',
            boxSizing: 'border-box',
            color: '#1C1917',
          }"
        >
      </div>

      <div
        style="display:flex;gap:5px;padding:0 14px 10px;
          overflow-x:auto;flex-shrink:0;background:white"
      >
        <button
          v-for="f in FILTERS"
          :key="f.key"
          :style="{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '8px 14px',
            borderRadius: '20px',
            border: 'none',
            background: tasksStore.filter === f.key ? '#EA580C' : 'white',
            color: tasksStore.filter === f.key ? 'white' : '#78716C',
            fontSize: '11px',
            fontWeight: '700',
            cursor: 'pointer',
            fontFamily: 'inherit',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }"
          type="button"
          @click="tasksStore.filter = f.key"
        >
          {{ f.label }}
          <span
            :style="{
              background: tasksStore.filter === f.key
                ? 'rgba(255,255,255,.3)' : 'rgba(234,88,12,.12)',
              color: tasksStore.filter === f.key ? 'white' : '#EA580C',
              padding: '0 6px',
              borderRadius: '8px',
              fontSize: '10px',
              fontWeight: '700',
            }"
          >
            {{ tasksStore.counts[f.key] }}
          </span>
        </button>
      </div>

      <div style="flex:1;overflow-y:auto;padding:0 16px 16px">
        <template v-if="tasksStore.activeTasks.length > 0">
          <div
            style="font-size:10px;font-weight:700;color:#A8A29E;
              padding:10px 14px 4px;letter-spacing:.5px"
          >
            期日・優先順
          </div>
          <div
            style="background:white;border-radius:16px;overflow:hidden;margin-bottom:10px"
          >
            <div
              v-for="task in tasksStore.activeTasks"
              :key="task.id"
              style="position:relative;overflow:hidden"
              @touchstart="event => onTouchStart(event, task.id)"
              @touchmove="event => onTouchMove(event, task.id)"
              @touchend="onTouchEnd"
            >
              <div
                style="position:absolute;inset:0;background:linear-gradient(135deg,#16A34A,#4ADE80);
                  display:flex;align-items:center;justify-content:flex-end;
                  padding-right:20px"
              >
                <span style="font-size:20px">✅</span>
              </div>

              <div
                :style="{
                  transform: rowTranslate(task.id),
                  transition: swipingId === task.id ? 'none' : 'transform .3s',
                  background: 'white',
                  padding: '11px 13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  borderBottom: '1px solid rgba(234,88,12,.08)',
                }"
                @click="openEditModal(task)"
              >
                <button
                  :style="{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    border: '2px solid',
                    borderColor: task.done ? '#16A34A' : priColor(task.pri),
                    background: task.done ? '#16A34A' : 'white',
                    flexShrink: 0,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                  }"
                  type="button"
                  @click.stop="event => completeByButton(task.id, event)"
                >
                  <span v-if="task.done" style="color:white">✓</span>
                </button>

                <div style="flex:1;min-width:0">
                  <div
                    :style="{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: task.done ? '#A8A29E' : '#1C1917',
                      textDecoration: task.done ? 'line-through' : 'none',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }"
                  >
                    {{ task.text }}
                  </div>
                  <div
                    v-if="task.date || task.time || task.deadline || task.aiEffort"
                    style="display:flex;gap:6px;margin-top:2px;flex-wrap:wrap"
                  >
                    <span v-if="task.date" style="font-size:10px;color:#A8A29E">
                      📅 {{ task.date }}
                    </span>
                    <span v-if="task.time" style="font-size:10px;color:#A8A29E">
                      🕐 {{ task.time }}
                    </span>
                    <span v-if="task.deadline" style="font-size:10px;color:#DC2626">
                      ⏰ {{ task.deadline }}
                    </span>
                    <span v-if="task.aiEffort" style="font-size:10px;color:#A8A29E">
                      ⏱ {{ task.aiEffort }}
                    </span>
                  </div>
                </div>

                <button
                  v-if="!task.deferred && !task.done"
                  style="font-size:10px;font-weight:700;padding:3px 8px;
                    border-radius:7px;border:none;background:#FEF3C7;
                    color:#B45309;flex-shrink:0;cursor:pointer;font-family:inherit"
                  type="button"
                  @click.stop="deferTask(task.id)"
                >
                  後回し
                </button>

                <button
                  :style="{
                    fontSize: '10px',
                    fontWeight: '700',
                    padding: '3px 8px',
                    borderRadius: '7px',
                    border: 'none',
                    background: statusBg(task.status),
                    color: statusColor(task.status),
                    flexShrink: 0,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }"
                  type="button"
                  @click.stop="cycleStatus(task)"
                >
                  {{ statusLabel(task.status) }}
                </button>

                <span
                  :style="{
                    fontSize: '10px',
                    fontWeight: '700',
                    padding: '3px 7px',
                    borderRadius: '6px',
                    background: `${priColor(task.pri)}22`,
                    color: priColor(task.pri),
                    flexShrink: 0,
                  }"
                >
                  {{ priLabel(task.pri) }}
                </span>
              </div>
            </div>
          </div>
        </template>

        <template v-if="tasksStore.undatedTasks.length > 0">
          <div
            style="font-size:10px;font-weight:700;color:#A8A29E;
              padding:10px 14px 4px;letter-spacing:.5px"
          >
            期日未設定
          </div>
          <div
            style="background:white;border-radius:16px;overflow:hidden;margin-bottom:10px"
          >
            <div
              v-for="task in tasksStore.undatedTasks"
              :key="task.id"
              style="position:relative;overflow:hidden"
              @touchstart="event => onTouchStart(event, task.id)"
              @touchmove="event => onTouchMove(event, task.id)"
              @touchend="onTouchEnd"
            >
              <div
                style="position:absolute;inset:0;background:linear-gradient(135deg,#16A34A,#4ADE80);
                  display:flex;align-items:center;justify-content:flex-end;
                  padding-right:20px"
              >
                <span style="font-size:20px">✅</span>
              </div>
              <div
                :style="{
                  transform: rowTranslate(task.id),
                  transition: swipingId === task.id ? 'none' : 'transform .3s',
                  background: 'white',
                  padding: '11px 13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  borderBottom: '1px solid rgba(234,88,12,.08)',
                }"
                @click="openEditModal(task)"
              >
                <button
                  :style="{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    border: '2px solid',
                    borderColor: priColor(task.pri),
                    background: 'white',
                    flexShrink: 0,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }"
                  type="button"
                  @click.stop="event => completeByButton(task.id, event)"
                />
                <div style="flex:1;min-width:0">
                  <div
                    style="font-size:13px;font-weight:600;color:#1C1917;
                      white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
                  >
                    {{ task.text }}
                  </div>
                </div>
                <button
                  v-if="!task.deferred && !task.done"
                  style="font-size:10px;font-weight:700;padding:3px 8px;
                    border-radius:7px;border:none;background:#FEF3C7;
                    color:#B45309;flex-shrink:0;cursor:pointer;font-family:inherit"
                  type="button"
                  @click.stop="deferTask(task.id)"
                >
                  後回し
                </button>
                <button
                  :style="{
                    fontSize: '10px',
                    fontWeight: '700',
                    padding: '3px 8px',
                    borderRadius: '7px',
                    border: 'none',
                    background: statusBg(task.status),
                    color: statusColor(task.status),
                    flexShrink: 0,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }"
                  type="button"
                  @click.stop="cycleStatus(task)"
                >
                  {{ statusLabel(task.status) }}
                </button>
                <span
                  :style="{
                    fontSize: '10px',
                    fontWeight: '700',
                    padding: '3px 7px',
                    borderRadius: '6px',
                    background: `${priColor(task.pri)}22`,
                    color: priColor(task.pri),
                    flexShrink: 0,
                  }"
                >
                  {{ priLabel(task.pri) }}
                </span>
              </div>
            </div>
          </div>
        </template>

        <template v-if="tasksStore.filter === 'all' && tasksStore.deferredTasks.length > 0">
          <div
            style="font-size:10px;font-weight:700;color:#A8A29E;
              padding:10px 14px 4px;letter-spacing:.5px"
          >
            先送り中
          </div>
          <div
            style="background:white;border-radius:16px;overflow:hidden;margin-bottom:10px"
          >
            <div
              v-for="task in tasksStore.deferredTasks"
              :key="task.id"
              style="padding:11px 13px;display:flex;align-items:center;gap:10px;
                border-bottom:1px solid rgba(234,88,12,.08);opacity:.68;cursor:pointer"
              @click="openEditModal(task)"
            >
              <div style="flex:1;min-width:0">
                <div
                  style="font-size:13px;font-weight:600;color:#78716C;
                    white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
                >
                  {{ task.text }}
                </div>
              </div>
              <span
                style="font-size:10px;font-weight:700;padding:3px 8px;
                  border-radius:7px;background:#FEF3C7;color:#B45309;flex-shrink:0"
              >
                先送り
              </span>
              <button
                :style="{
                  fontSize: '10px',
                  fontWeight: '700',
                  padding: '3px 8px',
                  borderRadius: '7px',
                  border: 'none',
                  background: statusBg(task.status),
                  color: statusColor(task.status),
                  flexShrink: 0,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click.stop="cycleStatus(task)"
              >
                {{ statusLabel(task.status) }}
              </button>
              <span
                :style="{
                  fontSize: '10px',
                  fontWeight: '700',
                  padding: '3px 7px',
                  borderRadius: '6px',
                  background: `${priColor(task.pri)}22`,
                  color: priColor(task.pri),
                  flexShrink: 0,
                }"
              >
                {{ priLabel(task.pri) }}
              </span>
            </div>
          </div>
        </template>

        <template v-if="tasksStore.doneTasks.length > 0 && tasksStore.filter === 'done'">
          <div
            style="font-size:10px;font-weight:700;color:#A8A29E;
              padding:10px 14px 4px;letter-spacing:.5px"
          >
            完了済み
          </div>
          <div
            style="background:white;border-radius:16px;overflow:hidden;margin-bottom:10px"
          >
            <div
              v-for="task in tasksStore.doneTasks"
              :key="task.id"
              style="padding:11px 13px;display:flex;align-items:center;gap:10px;
                border-bottom:1px solid rgba(234,88,12,.08);cursor:pointer"
              @click="openEditModal(task)"
            >
              <div
                style="width:22px;height:22px;border-radius:50%;
                  background:#16A34A;display:flex;align-items:center;
                  justify-content:center;flex-shrink:0"
              >
                <span style="color:white;font-size:12px">✓</span>
              </div>
              <div
                style="flex:1;font-size:13px;font-weight:600;color:#A8A29E;
                  text-decoration:line-through;
                  white-space:nowrap;overflow:hidden;text-overflow:ellipsis"
              >
                {{ task.text }}
              </div>
              <button
                :style="{
                  fontSize: '10px',
                  fontWeight: '700',
                  padding: '3px 8px',
                  borderRadius: '7px',
                  border: 'none',
                  background: statusBg(task.status),
                  color: statusColor(task.status),
                  flexShrink: 0,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click.stop="cycleStatus(task)"
              >
                {{ statusLabel(task.status) }}
              </button>
            </div>
          </div>
        </template>

        <div
          v-if="
            tasksStore.activeTasks.length === 0 &&
              tasksStore.undatedTasks.length === 0 &&
              tasksStore.deferredTasks.length === 0 &&
              tasksStore.doneTasks.length === 0
          "
          style="text-align:center;padding:60px 20px;color:#A8A29E"
        >
          <div style="font-size:40px;margin-bottom:12px">
            ✅
          </div>
          <div style="font-size:14px">
            タスクがありません 🎉
          </div>
        </div>
      </div>

      <button
        style="position:fixed;bottom:90px;right:calc(50% - 215px + 20px);
          width:52px;height:52px;border-radius:50%;border:none;
          background:linear-gradient(135deg,#F97316,#EAB308);
          color:white;font-size:26px;cursor:pointer;
          box-shadow:0 4px 16px rgba(234,88,12,.4);
          display:flex;align-items:center;justify-content:center;
          z-index:50"
        type="button"
        @click="openCreateModal"
      >
        +
      </button>
    </div>

    <div
      v-else-if="seg === 'goals'"
      style="flex:1;overflow-y:auto;background:#FAFAF9"
    >
      <GoalsView />
    </div>

    <div
      v-else-if="seg === 'schedule'"
      style="flex:1;overflow:hidden;display:flex;flex-direction:column"
    >
      <GanttView />
    </div>

    <div
      v-else-if="seg === 'skills'"
      style="flex:1;overflow-y:auto;background:#FAFAF9"
    >
      <SkillsView />
    </div>

    <div
      v-else
      style="flex:1;display:flex;align-items:center;
        justify-content:center;color:#A8A29E;font-size:14px"
    >
      スケジュール画面（次のタスクで実装）
    </div>

    <Teleport to="body">
      <TaskEditModal
        v-if="showModal"
        :task="editingTask"
        @close="showModal = false"
      />
    </Teleport>
  </div>
</template>

<style>
@keyframes particle-fly {
  0% {
    transform: translate(0, 0) scale(1);
    opacity: 1;
  }

  100% {
    transform: translate(var(--dx), var(--dy)) scale(0);
    opacity: 0;
  }
}
</style>
