<script setup lang="ts">
import { useGoalsStore } from '~/stores/goals'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import { PRI_COL, PRI_LBL } from '~/constants/theme'
import type { Task } from '~/types'

const props = defineProps<{ task: Task }>()
const emit = defineEmits<{
  close: []
  edit: []
  complete: [id: string, x?: number, y?: number]
}>()

const goalsStore = useGoalsStore()
const tasksStore = useTasksStore()
const ui = useUiStore()

const goal = computed(() => goalsStore.goals.find(item => item.id === props.task.goalId))
const statusInfo = computed(() => {
  if (props.task.done || props.task.status === 'done') return { label: '完了', color: '#15803D' }
  if (props.task.status === 'in_progress') return { label: '進行中', color: '#EA580C' }
  return { label: '未着手', color: '#78716C' }
})

async function deferTask() {
  await tasksStore.updateTask(props.task.id, { deferred: true })
  ui.showToast('先送りにしました☕')
  emit('close')
}

async function removeTask() {
  const confirmed = await ui.confirmModal({
    title: 'タスクを削除しますか？',
    message: 'この操作は取り消せません',
  })
  if (!confirmed) return
  await tasksStore.deleteTask(props.task.id)
  ui.showToast('タスクを削除しました')
  emit('close')
}

function complete(event: MouseEvent) {
  const el = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const rect = el?.getBoundingClientRect()
  emit('complete', props.task.id, rect ? rect.left + rect.width / 2 : undefined, rect ? rect.top + rect.height / 2 : undefined)
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="sheet">
      <div class="handle" />
      <div class="heading">
        <div style="flex:1;min-width:0;padding-right:8px">
          <div class="task-title">{{ task.text }}{{ task.routine ? ' 🕐' : '' }}</div>
          <span class="status" :style="{ color: statusInfo.color, background: `${statusInfo.color}14` }">{{ statusInfo.label }}</span>
        </div>
        <button class="edit" type="button" aria-label="編集" @click="emit('edit')">✎</button>
      </div>
      <div class="details">
        <div v-if="task.aiEffort" class="effort">⏱ <strong>工数 {{ task.aiEffort }}</strong></div>
        <div v-if="task.date">📅 期日: {{ task.date }}{{ task.time ? ` ${task.time}` : '' }}</div>
        <div v-if="goal" class="goal">🎯 目標: {{ goal.title }}</div>
        <div v-if="task.deadline" class="deadline">🔴 締め切り: {{ task.deadline }}</div>
        <div v-if="task.pri <= 2" :style="{ color: PRI_COL[task.pri - 1] }">● 優先度: {{ PRI_LBL[task.pri - 1] }}</div>
      </div>
      <div v-if="!task.done" class="main-actions">
        <button class="done" type="button" @click="complete">✅ やった <span>→</span></button>
        <button class="defer" type="button" @click="deferTask">先送り</button>
      </div>
      <div class="delete-wrap"><button type="button" @click="removeTask">タスクを削除</button></div>
    </div>
  </div>
</template>

<style scoped>
.overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:240;display:flex;align-items:flex-end;justify-content:center}.sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-width:430px;max-height:85svh;overflow-y:auto;padding:16px 18px 28px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 14px}.heading{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:14px}.task-title{font-size:17px;font-weight:700;color:#1C1917;margin-bottom:6px}.status{font-size:11px;padding:3px 10px;border-radius:10px;font-weight:700}.edit{width:34px;height:34px;border-radius:11px;border:none;background:#FFE4C4;color:#EA580C;cursor:pointer;font-size:15px}.details{display:flex;flex-direction:column;gap:8px;font-size:12px;color:#78716C}.effort{display:flex;gap:8px;align-items:center;padding:9px 12px;background:#BAE6FD;border-radius:12px;color:#0284C7}.goal{color:#EA580C;font-weight:600}.deadline{color:#DC2626}.main-actions{display:flex;gap:7px;margin-top:16px}.main-actions button{border:none;cursor:pointer;font-size:12px;font-family:inherit;font-weight:700}.done{flex:1;height:42px;border-radius:21px;background:#BBF7D0;color:#15803D;padding:4px 4px 4px 16px;display:flex;align-items:center;justify-content:space-between}.done span{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.55);display:flex;align-items:center;justify-content:center}.defer{padding:0 18px;background:#FDE68A;color:#B45309;border-radius:21px}.delete-wrap{text-align:center;margin-top:16px}.delete-wrap button{background:none;border:none;font-size:11px;color:#A8A29E;cursor:pointer;font-family:inherit;text-decoration:underline}
</style>
