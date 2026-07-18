<script setup lang="ts">
import { useGoalsStore, type GoalWithProg } from '~/stores/goals'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import type { Goal, Milestone, Task } from '~/types'

const goalsStore = useGoalsStore()
const tasksStore = useTasksStore()
const ui = useUiStore()

const openGoalIds = ref<Set<string>>(new Set())
const openMsIds = ref<Set<string>>(new Set())

function toggleGoal(id: string) {
  if (openGoalIds.value.has(id)) openGoalIds.value.delete(id)
  else openGoalIds.value.add(id)
}

function toggleMs(id: string) {
  if (openMsIds.value.has(id)) openMsIds.value.delete(id)
  else openMsIds.value.add(id)
}

const showCreateModal = ref(false)
const createForm = reactive({
  title: '',
  type: 'short' as Goal['type'],
  due: '',
})

async function handleCreate() {
  if (!createForm.title.trim()) return
  await goalsStore.addGoal({
    title: createForm.title.trim(),
    type: createForm.type,
    due: createForm.due || undefined,
    tags: [],
  })
  createForm.title = ''
  createForm.due = ''
  showCreateModal.value = false
  ui.showToast('🎯 目標を追加しました')
}

const editingTagGoalId = ref<string | null>(null)
const tagInput = ref('')

function startTagEdit(goalId: string, currentTags: string[]) {
  editingTagGoalId.value = goalId
  tagInput.value = currentTags.join(', ')
}

async function saveTag(goalId: string) {
  const tags = tagInput.value
    .split(/[,、，]/)
    .map(tag => tag.trim())
    .filter(Boolean)
  await goalsStore.updateTags(goalId, tags)
  editingTagGoalId.value = null
  ui.showToast('🏷️ タグを更新しました')
}

const addingMsGoalId = ref<string | null>(null)
const newMsText = ref('')

async function handleAddMs(goalId: string) {
  if (!newMsText.value.trim()) return
  await goalsStore.addMilestone(goalId, newMsText.value.trim())
  newMsText.value = ''
  addingMsGoalId.value = null
}

const editingMsId = ref<string | null>(null)
const editingMsText = ref('')

function startMsEdit(msId: string, title: string) {
  editingMsId.value = msId
  editingMsText.value = title
}

async function saveMsTitle(goalId: string, msId: string) {
  if (!editingMsText.value.trim()) return
  await goalsStore.updateMilestone(goalId, msId, { title: editingMsText.value.trim() })
  editingMsId.value = null
}

const addingTaskMsId = ref<string | null>(null)
const newTaskText = ref('')

async function handleAddMsTask(goalId: string, msId: string) {
  if (!newTaskText.value.trim()) return
  await goalsStore.addTaskToMilestone(goalId, msId, newTaskText.value.trim())
  newTaskText.value = ''
  addingTaskMsId.value = null
  ui.showToast('➕ タスクを追加しました')
}

async function handleRemoveGoal(goalId: string) {
  if (!confirm('この目標を削除しますか？\n紐づくタスクの目標設定はクリアされます。')) return
  await goalsStore.removeGoal(goalId)
}

function getMsTasks(goalId: string, msId: string): Task[] {
  return tasksStore.tasks.filter(task => task.goalId === goalId && task.msId === msId)
}

function sectionGoals(type: Goal['type']): GoalWithProg[] {
  return type === 'short' ? goalsStore.shortGoals : goalsStore.longGoals
}

const inputStyle = {
  padding: '9px 12px',
  borderRadius: '10px',
  border: '1.5px solid rgba(234,88,12,.2)',
  fontSize: '13px',
  fontFamily: 'inherit',
  outline: 'none',
  color: '#1C1917',
  background: 'white',
  boxSizing: 'border-box' as const,
}

const SECTION_INFO = {
  short: { label: '📌 短期目標', desc: '数週間〜数ヶ月で達成したい目標' },
  long: { label: '🎯 長期目標', desc: '数年かけて達成したい大きな目標' },
} as const

const GOAL_TYPES: Goal['type'][] = ['short', 'long']
const CREATE_TYPES: Array<{ value: Goal['type'], label: string }> = [
  { value: 'short', label: '短期' },
  { value: 'long', label: '長期' },
]
</script>

<template>
  <div style="padding:12px 14px 30px;background:#FFF8F0;min-height:100%">
    <div
      v-for="type in GOAL_TYPES"
      :key="type"
      style="margin-bottom:18px"
    >
      <div
        style="display:flex;align-items:center;justify-content:space-between;
          margin-bottom:10px"
      >
        <div>
          <div style="font-size:13px;font-weight:700;color:#1C1917">
            {{ SECTION_INFO[type].label }}
          </div>
          <div style="font-size:10px;color:#A8A29E;margin-top:1px">
            {{ SECTION_INFO[type].desc }}
          </div>
        </div>
        <button
          :style="{
            padding: '6px 13px',
            borderRadius: '20px',
            border: 'none',
            background: 'linear-gradient(135deg,#F97316,#EAB308)',
            color: 'white',
            fontSize: '11px',
            fontWeight: '700',
            cursor: 'pointer',
            fontFamily: 'inherit',
            boxShadow: '0 4px 12px rgba(234,88,12,.3)',
          }"
          type="button"
          @click="() => { createForm.type = type; showCreateModal = true }"
        >
          ＋ 追加
        </button>
      </div>

      <div>
        <div
          v-for="goal in sectionGoals(type)"
          :key="goal.id"
          style="background:white;border-radius:16px;overflow:hidden;
            box-shadow:0 2px 14px rgba(28,25,23,.07);
            margin-bottom:10px"
        >
          <div
            style="padding:13px 14px;cursor:pointer"
            @click="toggleGoal(goal.id)"
          >
            <div style="display:flex;align-items:center;gap:10px">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#A8A29E"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                :style="{
                  transform: openGoalIds.has(goal.id) ? 'rotate(90deg)' : 'rotate(0deg)',
                  transition: 'transform .2s',
                  flexShrink: 0,
                }"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>

              <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:center;gap:6px">
                  <span
                    :style="{
                      fontSize: '13px',
                      fontWeight: '700',
                      color: goal.calcedProg >= 100 ? '#A8A29E' : '#1C1917',
                      textDecoration: goal.calcedProg >= 100 ? 'line-through' : 'none',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }"
                  >
                    {{ goal.title }}
                  </span>
                  <span v-if="goal.calcedProg >= 100" style="font-size:13px">🎉</span>
                </div>

                <div
                  v-if="goal.milestones.length > 0 ||
                    tasksStore.tasks.some(task => task.goalId === goal.id)"
                  style="margin-top:5px"
                >
                  <div
                    style="height:5px;background:rgba(234,88,12,.08);
                      border-radius:99px;overflow:hidden"
                  >
                    <div
                      :style="{
                        height: '100%',
                        width: Math.min(goal.calcedProg, 100) + '%',
                        background: goal.calcedProg >= 100 ? '#15803D' : '#EA580C',
                        borderRadius: '99px',
                        transition: 'width .4s',
                      }"
                    />
                  </div>
                  <div
                    style="display:flex;justify-content:space-between;
                      font-size:10px;color:#A8A29E;margin-top:2px"
                  >
                    <span>進捗</span>
                    <span style="font-weight:700;color:#EA580C">
                      {{ goal.calcedProg }}%
                    </span>
                  </div>
                </div>
              </div>

              <button
                style="background:none;border:none;color:#A8A29E;
                  font-size:16px;cursor:pointer;padding:4px;flex-shrink:0"
                type="button"
                @click.stop="handleRemoveGoal(goal.id)"
              >
                ×
              </button>
            </div>

            <div
              style="display:flex;gap:7px;margin-top:7px;
                padding-left:24px;flex-wrap:wrap"
            >
              <span
                v-if="goal.due"
                style="font-size:10px;color:#A8A29E"
              >
                📅 {{ goal.due }}
              </span>
              <span
                v-if="goal.type === 'long'"
                style="font-size:10px;color:#A8A29E"
              >
                ・長期目標
              </span>
              <span
                v-for="tag in goal.tags"
                :key="tag"
                style="font-size:10px;padding:2px 8px;border-radius:9px;
                  background:#FFE4C4;color:#7C2D12;font-weight:600"
              >
                {{ tag }}
              </span>
            </div>
          </div>

          <div v-if="openGoalIds.has(goal.id)">
            <div
              style="border-top:1px solid rgba(234,88,12,.08);padding:12px 14px;
                display:flex;flex-direction:column;gap:12px"
            >
              <div>
                <div
                  style="font-size:11px;font-weight:700;color:#A8A29E;
                    margin-bottom:6px;letter-spacing:.5px"
                >
                  タグ（スキル連携キー）
                </div>
                <div v-if="editingTagGoalId === goal.id" style="display:flex;gap:8px">
                  <input
                    v-model="tagInput"
                    placeholder="英語, プログラミング（カンマ区切り）"
                    :style="{ ...inputStyle, flex: 1 }"
                    @keydown.enter="saveTag(goal.id)"
                  >
                  <button
                    :style="{
                      padding: '9px 14px',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'linear-gradient(135deg,#F97316,#EAB308)',
                      color: 'white',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }"
                    type="button"
                    @click="saveTag(goal.id)"
                  >
                    保存
                  </button>
                </div>
                <button
                  v-else
                  style="font-size:12px;color:#EA580C;background:none;
                    border:1.5px dashed rgba(234,88,12,.3);border-radius:8px;
                    padding:5px 12px;cursor:pointer;font-family:inherit"
                  type="button"
                  @click="startTagEdit(goal.id, goal.tags)"
                >
                  {{ goal.tags.length > 0 ? '✏️ タグを編集' : '＋ タグを追加' }}
                </button>
              </div>

              <div>
                <div
                  style="font-size:11px;font-weight:700;color:#A8A29E;
                    margin-bottom:8px;letter-spacing:.5px"
                >
                  マイルストーン
                </div>

                <div style="display:flex;flex-direction:column;gap:8px">
                  <div
                    v-for="ms in goal.milestones"
                    :key="ms.id"
                    style="background:rgba(234,88,12,.04);border-radius:12px;
                      overflow:hidden;margin-bottom:6px"
                  >
                    <div
                      style="display:flex;align-items:center;gap:8px;
                        padding:9px 11px;cursor:pointer"
                      @click="toggleMs(ms.id)"
                    >
                      <button
                        :style="{
                          width: '18px',
                          height: '18px',
                          borderRadius: '50%',
                          border: '2px solid',
                          borderColor: ms.done ? '#15803D' : 'rgba(234,88,12,.3)',
                          background: ms.done ? '#15803D' : 'white',
                          flexShrink: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '10px',
                        }"
                        type="button"
                        @click.stop="goalsStore.updateMilestone(goal.id, ms.id, { done: !ms.done })"
                      >
                        <span v-if="ms.done" style="color:white;font-size:9px">✓</span>
                      </button>

                      <input
                        v-if="editingMsId === ms.id"
                        v-model="editingMsText"
                        style="flex:1;border:none;background:rgba(255,255,255,.8);
                          border-radius:7px;padding:3px 8px;font-size:12px;
                          font-family:inherit;outline:none;color:#1C1917"
                        @keydown.enter="saveMsTitle(goal.id, ms.id)"
                        @keydown.escape="editingMsId = null"
                        @blur="saveMsTitle(goal.id, ms.id)"
                        @click.stop
                      >
                      <span
                        v-else
                        :style="{
                          fontSize: '12px',
                          fontWeight: '600',
                          color: ms.done ? '#A8A29E' : '#1C1917',
                          textDecoration: ms.done ? 'line-through' : 'none',
                          flex: 1,
                        }"
                        @click.stop="startMsEdit(ms.id, ms.title)"
                      >
                        {{ ms.title }}
                      </span>

                      <span style="font-size:10px;color:#A8A29E;flex-shrink:0">
                        {{ getMsTasks(goal.id, ms.id).filter(task => task.done).length }}
                        /{{ getMsTasks(goal.id, ms.id).length }}
                      </span>

                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#A8A29E"
                        stroke-width="2.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        :style="{
                          transform: openMsIds.has(ms.id) ? 'rotate(90deg)' : 'rotate(0deg)',
                          transition: 'transform .2s',
                          flexShrink: 0,
                        }"
                      >
                        <path d="M9 18l6-6-6-6" />
                      </svg>

                      <button
                        style="background:none;border:none;color:#D6D3D1;
                          font-size:14px;cursor:pointer;padding:2px;flex-shrink:0"
                        type="button"
                        @click.stop="goalsStore.removeMilestone(goal.id, ms.id)"
                      >
                        ×
                      </button>
                    </div>

                    <div v-if="openMsIds.has(ms.id)" style="padding:0 11px 8px">
                      <div
                        v-for="task in getMsTasks(goal.id, ms.id)"
                        :key="task.id"
                        style="display:flex;align-items:center;gap:8px;
                          padding:6px 0;border-top:1px solid rgba(234,88,12,.06)"
                      >
                        <button
                          :style="{
                            width: '15px',
                            height: '15px',
                            borderRadius: '50%',
                            border: '1.5px solid',
                            borderColor: task.done ? '#15803D' : 'rgba(234,88,12,.3)',
                            background: task.done ? '#15803D' : 'white',
                            flexShrink: 0,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }"
                          type="button"
                          @click="tasksStore.completeTask(task.id)"
                        >
                          <span v-if="task.done" style="color:white;font-size:8px">✓</span>
                        </button>
                        <span
                          :style="{
                            fontSize: '12px',
                            color: task.done ? '#A8A29E' : '#1C1917',
                            textDecoration: task.done ? 'line-through' : 'none',
                            flex: 1,
                          }"
                        >
                          {{ task.text }}
                        </span>
                      </div>

                      <div
                        v-if="addingTaskMsId === ms.id"
                        style="display:flex;gap:6px;margin-top:6px"
                      >
                        <input
                          v-model="newTaskText"
                          placeholder="タスク名..."
                          style="flex:1;border:none;background:rgba(255,255,255,.8);
                            border-radius:8px;padding:6px 10px;font-size:12px;
                            font-family:inherit;outline:none;color:#1C1917"
                          @keydown.enter="handleAddMsTask(goal.id, ms.id)"
                          @keydown.escape="addingTaskMsId = null"
                        >
                        <button
                          style="padding:6px 12px;border-radius:8px;border:none;
                            background:linear-gradient(135deg,#F97316,#EAB308);
                            color:white;font-size:11px;font-weight:700;
                            cursor:pointer;font-family:inherit;white-space:nowrap"
                          type="button"
                          @click="handleAddMsTask(goal.id, ms.id)"
                        >
                          追加
                        </button>
                      </div>
                      <button
                        v-else
                        style="font-size:11px;color:#A8A29E;background:none;
                          border:none;cursor:pointer;padding:5px 0;font-family:inherit"
                        type="button"
                        @click="addingTaskMsId = ms.id; newTaskText = ''"
                      >
                        ＋ タスクを追加
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  v-if="addingMsGoalId === goal.id"
                  style="display:flex;gap:7px;margin-top:6px"
                >
                  <input
                    v-model="newMsText"
                    placeholder="マイルストーン名..."
                    style="flex:1;border:none;background:rgba(234,88,12,.06);
                      border-radius:10px;padding:8px 11px;font-size:12px;
                      font-family:inherit;outline:none;color:#1C1917"
                    @keydown.enter="handleAddMs(goal.id)"
                    @keydown.escape="addingMsGoalId = null"
                  >
                  <button
                    style="padding:8px 14px;border-radius:10px;border:none;
                      background:linear-gradient(135deg,#F97316,#EAB308);
                      color:white;font-size:12px;font-weight:700;
                      cursor:pointer;font-family:inherit;white-space:nowrap"
                    type="button"
                    @click="handleAddMs(goal.id)"
                  >
                    追加
                  </button>
                </div>
                <button
                  v-else
                  style="font-size:12px;color:#EA580C;background:none;border:none;
                    cursor:pointer;padding:7px 0;font-family:inherit;
                    display:flex;align-items:center;gap:4px"
                  type="button"
                  @click="addingMsGoalId = goal.id; newMsText = ''"
                >
                  ＋ マイルストーンを追加
                </button>
              </div>
            </div>
          </div>
        </div>

        <div
          v-if="sectionGoals(type).length === 0"
          style="text-align:center;padding:32px 0;color:#A8A29E;font-size:13px"
        >
          {{ SECTION_INFO[type].label }}がまだありません
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="showCreateModal"
        style="position:fixed;inset:0;background:rgba(0,0,0,.5);
          z-index:200;display:flex;align-items:flex-end;justify-content:center"
        @click.self="showCreateModal = false"
      >
        <div
          style="width:100%;max-width:430px;background:white;
            border-radius:24px 24px 0 0;padding:24px 20px 40px"
        >
          <div
            style="width:36px;height:4px;border-radius:2px;
              background:#E7E5E4;margin:0 auto 20px"
          />
          <div style="font-size:16px;font-weight:700;color:#1C1917;margin-bottom:20px">
            目標を追加
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              目標名 *
            </div>
            <input
              v-model="createForm.title"
              placeholder="目標名を入力..."
              :style="{ ...inputStyle, width: '100%' }"
            >
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:8px">
              種別
            </div>
            <div style="display:flex;gap:8px">
              <button
                v-for="item in CREATE_TYPES"
                :key="item.value"
                :style="{
                  flex: 1,
                  padding: '10px 0',
                  borderRadius: '12px',
                  border: '1.5px solid',
                  borderColor: createForm.type === item.value
                    ? '#EA580C' : 'rgba(234,88,12,.2)',
                  background: createForm.type === item.value ? '#FFF3E0' : 'white',
                  color: createForm.type === item.value ? '#EA580C' : '#78716C',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="createForm.type = item.value"
              >
                {{ item.label }}
              </button>
            </div>
          </div>

          <div style="margin-bottom:24px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              期限（任意）
            </div>
            <input v-model="createForm.due" type="date" :style="{ ...inputStyle, width: '100%' }">
          </div>

          <button
            :disabled="!createForm.title.trim()"
            :style="{
              width: '100%',
              padding: '14px 0',
              borderRadius: '14px',
              border: 'none',
              background: createForm.title.trim()
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : '#E7E5E4',
              color: createForm.title.trim() ? 'white' : '#A8A29E',
              fontSize: '15px',
              fontWeight: '700',
              cursor: createForm.title.trim() ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
            }"
            type="button"
            @click="handleCreate"
          >
            追加する
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
