<script setup lang="ts">
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import type { Task, TaskStatus } from '~/types'

const props = defineProps<{
  task: Task | null
}>()

const emit = defineEmits<{
  close: []
}>()

const tasksStore = useTasksStore()
const ui = useUiStore()

const PRI_COL = ['#DC2626', '#B45309', '#EA580C', '#15803D', '#A8A29E'] as const
const PRI_LBL = ['最高', '高', '中', '低', 'その他'] as const

const PRIORITIES: Task['pri'][] = [1, 2, 3, 4, 5]

const STATUS_OPTIONS: Array<{ value: TaskStatus, label: string, color: string }> = [
  { value: 'todo', label: '未着手', color: '#78716C' },
  { value: 'in_progress', label: '進行中', color: '#EA580C' },
  { value: 'done', label: '完了', color: '#16A34A' },
]

type ToggleField = 'routine' | 'deferred'

const TOGGLE_OPTIONS: Array<{ field: ToggleField, label: string, desc: string }> = [
  { field: 'routine', label: 'ルーティン', desc: '毎日繰り返すタスク' },
  { field: 'deferred', label: '先送り', desc: '一旦後回しにする' },
]

const form = reactive({
  text: props.task?.text ?? '',
  pri: props.task?.pri ?? 3 as Task['pri'],
  status: props.task?.status ?? 'todo' as TaskStatus,
  date: props.task?.date ?? '',
  time: props.task?.time ?? '',
  deadline: props.task?.deadline ?? '',
  aiEffort: props.task?.aiEffort ?? '',
  routine: props.task?.routine ?? false,
  deferred: props.task?.deferred ?? false,
})

const isSaving = ref(false)

const inputStyle = {
  width: '100%',
  padding: '11px 14px',
  borderRadius: '12px',
  border: '1.5px solid rgba(234,88,12,.2)',
  fontSize: '14px',
  fontFamily: 'inherit',
  outline: 'none',
  color: '#1C1917',
  background: 'white',
  boxSizing: 'border-box' as const,
}

function optionalValue(value: string) {
  return value.trim() || undefined
}

function priColor(pri: Task['pri']) {
  return PRI_COL[pri - 1] ?? '#A8A29E'
}

function priLabel(pri: Task['pri']) {
  return PRI_LBL[pri - 1] ?? 'その他'
}

async function handleSave() {
  if (!form.text.trim()) return
  isSaving.value = true
  try {
    const input = {
      text: form.text.trim(),
      pri: form.pri,
      status: form.status,
      date: optionalValue(form.date),
      time: optionalValue(form.time),
      deadline: optionalValue(form.deadline),
      aiEffort: optionalValue(form.aiEffort),
      routine: form.routine,
      deferred: form.deferred,
    }

    if (props.task) {
      await tasksStore.updateTask(props.task.id, input)
      ui.showToast('✏️ タスクを更新しました')
    } else {
      await tasksStore.addTask({
        ...input,
        done: false,
        goalId: null,
        msId: null,
      })
      ui.showToast('➕ タスクを追加しました')
    }
    emit('close')
  } finally {
    isSaving.value = false
  }
}

async function handleDelete() {
  if (!props.task) return
  if (!confirm('このタスクを削除しますか？')) return
  await tasksStore.deleteTask(props.task.id)
  ui.showToast('🗑️ タスクを削除しました')
  emit('close')
}

function onOverlayClick(e: MouseEvent) {
  if (e.target === e.currentTarget) emit('close')
}
</script>

<template>
  <div
    style="position:fixed;inset:0;background:rgba(0,0,0,.5);
      z-index:200;display:flex;align-items:flex-end;justify-content:center"
    @click="onOverlayClick"
  >
    <div
      style="width:100%;max-width:430px;background:white;
        border-radius:24px 24px 0 0;padding:24px 20px 40px;
        max-height:90svh;overflow-y:auto"
    >
      <div
        style="width:36px;height:4px;border-radius:2px;
          background:#E7E5E4;margin:0 auto 20px"
      />

      <div
        style="font-size:16px;font-weight:700;color:#1C1917;
          margin-bottom:20px"
      >
        {{ task ? 'タスクを編集' : 'タスクを追加' }}
      </div>

      <div style="margin-bottom:16px">
        <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
          タスク名 *
        </div>
        <input
          v-model="form.text"
          placeholder="タスク名を入力..."
          :style="inputStyle"
        >
      </div>

      <div style="margin-bottom:16px">
        <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:8px">
          優先度
        </div>
        <div style="display:flex;gap:6px">
          <button
            v-for="p in PRIORITIES"
            :key="p"
            :style="{
              flex: 1,
              padding: '8px 0',
              borderRadius: '10px',
              border: '1.5px solid',
              borderColor: form.pri === p ? priColor(p) : 'rgba(234,88,12,.15)',
              background: form.pri === p ? `${priColor(p)}22` : 'white',
              color: form.pri === p ? priColor(p) : '#A8A29E',
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }"
            type="button"
            @click="form.pri = p"
          >
            {{ priLabel(p) }}
          </button>
        </div>
      </div>

      <div style="margin-bottom:16px">
        <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:8px">
          ステータス
        </div>
        <div style="display:flex;gap:6px">
          <button
            v-for="statusOption in STATUS_OPTIONS"
            :key="statusOption.value"
            :style="{
              flex: 1,
              padding: '8px 0',
              borderRadius: '10px',
              border: '1.5px solid',
              borderColor: form.status === statusOption.value ? statusOption.color : 'rgba(0,0,0,.1)',
              background: form.status === statusOption.value ? `${statusOption.color}22` : 'white',
              color: form.status === statusOption.value ? statusOption.color : '#A8A29E',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }"
            type="button"
            @click="form.status = statusOption.value"
          >
            {{ statusOption.label }}
          </button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">
        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            日付
          </div>
          <input v-model="form.date" type="date" :style="inputStyle">
        </div>
        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            時刻
          </div>
          <input v-model="form.time" type="time" :style="inputStyle">
        </div>
      </div>

      <div style="margin-bottom:16px">
        <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
          締切日
        </div>
        <input v-model="form.deadline" type="date" :style="inputStyle">
      </div>

      <div style="margin-bottom:16px">
        <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
          見積工数
        </div>
        <input
          v-model="form.aiEffort"
          placeholder="例: 約30分、1〜2時間"
          :style="inputStyle"
        >
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:24px">
        <div
          v-for="option in TOGGLE_OPTIONS"
          :key="option.field"
          style="display:flex;align-items:center;justify-content:space-between;
            padding:12px 14px;background:#FAFAF9;border-radius:12px"
        >
          <div>
            <div style="font-size:13px;font-weight:600;color:#1C1917">
              {{ option.label }}
            </div>
            <div style="font-size:11px;color:#A8A29E;margin-top:2px">
              {{ option.desc }}
            </div>
          </div>
          <button
            :style="{
              width: '44px',
              height: '24px',
              borderRadius: '12px',
              border: 'none',
              background: form[option.field]
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : '#E7E5E4',
              cursor: 'pointer',
              position: 'relative',
              transition: 'background .2s',
              flexShrink: 0,
            }"
            type="button"
            @click="form[option.field] = !form[option.field]"
          >
            <div
              :style="{
                position: 'absolute',
                top: '2px',
                left: form[option.field] ? '22px' : '2px',
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                background: 'white',
                transition: 'left .2s',
                boxShadow: '0 1px 3px rgba(0,0,0,.2)',
              }"
            />
          </button>
        </div>
      </div>

      <button
        :disabled="!form.text.trim() || isSaving"
        :style="{
          width: '100%',
          padding: '4px 6px 4px 22px',
          borderRadius: '30px',
          border: 'none',
          background: form.text.trim()
            ? 'linear-gradient(135deg,#F97316,#EAB308)'
            : '#E7E5E4',
          color: form.text.trim() ? 'white' : '#A8A29E',
          fontSize: '14px',
          fontWeight: '600',
          cursor: form.text.trim() && !isSaving ? 'pointer' : 'not-allowed',
          fontFamily: 'inherit',
          marginBottom: task ? '10px' : '0',
          height: '50px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: form.text.trim()
            ? '0 8px 22px rgba(234,88,12,.3)'
            : 'none',
        }"
        type="button"
        @click="handleSave"
      >
        <span>{{ task ? 'タスクを更新する' : 'タスクを追加する' }}</span>
        <span
          :style="{
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            background: form.text.trim()
              ? 'rgba(255,255,255,.25)'
              : 'rgba(168,162,158,.16)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            :stroke="form.text.trim() ? 'white' : '#A8A29E'"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>

      <button
        v-if="task"
        style="width:100%;padding:12px 0;border-radius:14px;
          border:1.5px solid #FCA5A5;background:white;color:#DC2626;
          font-size:14px;font-weight:600;cursor:pointer;font-family:inherit"
        type="button"
        @click="handleDelete"
      >
        削除する
      </button>
    </div>
  </div>
</template>
