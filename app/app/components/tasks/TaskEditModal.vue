<script setup lang="ts">
import { useGoalsStore } from '~/stores/goals'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import { todayStr } from '~/utils/date'
import { PRI_LBL } from '~/constants/theme'
import type { Task, TaskStatus } from '~/types'

const props = defineProps<{ task: Task | null }>()
const emit = defineEmits<{ close: [] }>()

const tasksStore = useTasksStore()
const goalsStore = useGoalsStore()
const ui = useUiStore()

const expanded = ref(Boolean(props.task))
const isSaving = ref(false)
const form = reactive({
  text: props.task?.text ?? '',
  pri: props.task?.pri ?? 3 as Task['pri'],
  status: props.task?.status ?? 'todo' as TaskStatus,
  date: props.task?.date ?? '',
  time: props.task?.time ?? '',
  deadline: props.task?.deadline ?? '',
  goalId: props.task?.goalId ?? '',
  aiEffort: props.task?.aiEffort ?? '',
  routine: props.task?.routine ?? false,
})

function optional(value: string): string | undefined {
  return value.trim() || undefined
}

async function save() {
  if (!form.text.trim()) return
  isSaving.value = true
  try {
    const done = form.status === 'done'
    const input: Omit<Task, 'id'> = {
      text: form.text.trim(),
      pri: form.pri,
      status: form.status,
      date: optional(form.date),
      time: optional(form.time),
      deadline: optional(form.deadline),
      goalId: form.goalId || null,
      msId: props.task?.msId ?? null,
      aiEffort: optional(form.aiEffort),
      routine: form.routine,
      deferred: props.task?.deferred ?? false,
      done,
      completedDate: done ? (props.task?.completedDate ?? todayStr()) : undefined,
      nextTaskId: props.task?.nextTaskId ?? null,
    }

    if (props.task) {
      const wasDone = props.task.done
      await tasksStore.updateTask(props.task.id, input)
      if (done && !wasDone) await tasksStore.completeTask(props.task.id)
      ui.showToast('✏️ タスクを更新しました')
    } else {
      const created = await tasksStore.addTask(input)
      if (done) await tasksStore.completeTask(created.id)
      ui.showToast(`「${created.text}」を追加しました`)
    }
    emit('close')
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="sheet">
      <div class="handle" />
      <div class="title">{{ task ? 'タスクを編集' : 'タスクを追加' }}</div>
      <input v-model="form.text" autofocus class="main-input" placeholder="何をしますか？">

      <button class="details-toggle" type="button" @click="expanded = !expanded">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" :style="{ transform: expanded ? 'rotate(90deg)' : 'none' }"><path d="M9 18l6-6-6-6" /></svg>
        {{ expanded ? '詳細を閉じる' : '詳細を設定する' }}
      </button>

      <div v-if="expanded">
        <div class="field">
          <label>ステータス</label>
          <div class="status-options">
            <button
              v-for="item in [
                { key: 'todo', label: '未着手', color: '#78716C' },
                { key: 'in_progress', label: '進行中', color: '#EA580C' },
                { key: 'done', label: '完了', color: '#15803D' },
              ]"
              :key="item.key"
              :style="{
                background: form.status === item.key ? item.color : '#FFE4C4',
                color: form.status === item.key ? 'white' : '#78716C',
              }"
              type="button"
              @click="form.status = item.key as TaskStatus"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div class="field">
          <label>工数（任意）</label>
          <input v-model="form.aiEffort" placeholder="例：約30分、1〜2時間">
        </div>

        <div class="two-cols field">
          <div>
            <label>優先度</label>
            <select v-model.number="form.pri">
              <option v-for="(label, i) in PRI_LBL" :key="label" :value="i + 1">{{ label }}</option>
            </select>
          </div>
          <div>
            <label>目標</label>
            <select v-model="form.goalId">
              <option value="">なし</option>
              <option v-for="goal in goalsStore.goals" :key="goal.id" :value="goal.id">{{ goal.title }}</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>期日・時間</label>
          <div class="two-cols">
            <input v-model="form.date" type="date">
            <input v-model="form.time" type="time">
          </div>
        </div>

        <div class="field deadline">
          <label>🔴 締め切り</label>
          <input v-model="form.deadline" type="date">
        </div>

        <div class="routine-row">
          <div>
            <div class="routine-title">🕐 ルーティンタスク</div>
            <div class="routine-copy">完了後、翌日にリセット</div>
          </div>
          <button class="toggle" :class="{ on: form.routine }" type="button" @click="form.routine = !form.routine">
            <span />
          </button>
        </div>
      </div>

      <div class="actions">
        <button class="cancel" type="button" @click="emit('close')">キャンセル</button>
        <button class="save" type="button" :disabled="!form.text.trim() || isSaving" @click="save">
          <span>保存</span><span class="arrow">→</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:250;display:flex;align-items:flex-end;justify-content:center}.sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-width:430px;max-height:92svh;overflow-y:auto;padding:16px 18px 30px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 16px}.title{font-size:16px;font-weight:700;color:#1C1917;margin-bottom:14px}.main-input,.field input,.field select{width:100%;padding:10px 12px;border:none;background:#FFF3E0;border-radius:11px;font-size:12px;font-family:inherit;color:#1C1917;box-sizing:border-box}.main-input{padding:12px 14px;border-radius:14px;font-size:14px;margin-bottom:12px}.details-toggle{display:flex;align-items:center;gap:5px;background:none;border:none;cursor:pointer;font-size:12px;color:#EA580C;margin-bottom:14px;font-family:inherit;font-weight:600;padding:0}.details-toggle svg{transition:transform .2s}.field{margin-bottom:12px}.field label{font-size:11px;font-weight:600;color:#A8A29E;display:block;margin-bottom:6px}.status-options{display:flex;gap:6px}.status-options button{flex:1;padding:7px 0;border-radius:11px;border:none;font-size:11px;cursor:pointer;font-family:inherit;font-weight:600}.two-cols{display:grid;grid-template-columns:1fr 1fr;gap:8px}.deadline label{color:#DC2626}.deadline input{border:1.5px solid rgba(220,38,38,.2);background:#FECACA}.routine-row{display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:#FFE4C4;border-radius:12px;margin-bottom:12px}.routine-title{font-size:12px;color:#1C1917;font-weight:600}.routine-copy{font-size:10px;color:#A8A29E}.toggle{width:38px;height:22px;border-radius:11px;border:none;background:rgba(91,95,239,.15);cursor:pointer;position:relative;transition:background .15s}.toggle.on{background:linear-gradient(135deg,#F97316,#EAB308)}.toggle span{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:white;transition:left .15s;box-shadow:0 1px 4px rgba(0,0,0,.25)}.toggle.on span{left:18px}.actions{display:flex;gap:8px;margin-top:6px}.actions button{border:none;border-radius:13px;cursor:pointer;font-size:13px;font-family:inherit}.cancel{padding:11px 16px;background:rgba(91,95,239,.08);color:#78716C}.save{height:44px;flex:1;padding:4px 4px 4px 20px;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:600;display:flex;align-items:center;justify-content:space-between}.save:disabled{background:rgba(91,95,239,.15);color:rgba(91,95,239,.4);cursor:not-allowed}.arrow{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center}
</style>

