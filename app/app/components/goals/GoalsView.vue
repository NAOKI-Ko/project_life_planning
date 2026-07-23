<script setup lang="ts">
import { useGoalsStore, type GoalWithProg } from '~/stores/goals'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import type { Goal, Task, TaskStatus } from '~/types'

const goalsStore = useGoalsStore()
const tasksStore = useTasksStore()
const ui = useUiStore()

const openGoalIds = ref<Set<string>>(new Set())
const openMsIds = ref<Set<string>>(new Set())

watch(
  () => goalsStore.goals.map(goal => goal.id),
  ids => openGoalIds.value = new Set([...openGoalIds.value, ...ids]),
  { immediate: true },
)
watch(
  () => goalsStore.goals.flatMap(goal => goal.milestones.map(ms => ms.id)),
  ids => openMsIds.value = new Set([...openMsIds.value, ...ids]),
  { immediate: true },
)

function toggleSet(target: 'goal' | 'milestone', id: string) {
  const source = target === 'goal' ? openGoalIds : openMsIds
  const next = new Set(source.value)
  next.has(id) ? next.delete(id) : next.add(id)
  source.value = next
}

const showCreateModal = ref(false)
const createForm = reactive({ title: '', type: 'short' as Goal['type'], due: '' })

function openCreate(type: Goal['type'] = 'short') {
  createForm.title = ''
  createForm.type = type
  createForm.due = ''
  showCreateModal.value = true
}

defineExpose({ openCreate })

async function createGoal() {
  if (!createForm.title.trim()) return
  await goalsStore.addGoal({
    title: createForm.title.trim(), type: createForm.type,
    due: createForm.due || undefined, tags: [],
  })
  showCreateModal.value = false
  ui.showToast(`「${createForm.title.trim()}」を追加しました`)
}

async function removeGoal(goal: GoalWithProg) {
  const confirmed = await ui.confirmModal({
    title: '目標を削除しますか？',
    message: '紐づくタスクの目標設定は解除されます。',
  })
  if (confirmed) await goalsStore.removeGoal(goal.id)
}

const addingMsGoalId = ref<string | null>(null)
const newMsText = ref('')
async function addMilestone(goalId: string) {
  if (!newMsText.value.trim()) return
  await goalsStore.addMilestone(goalId, newMsText.value.trim())
  newMsText.value = ''
  addingMsGoalId.value = null
}

const editingMsId = ref<string | null>(null)
const editingMsText = ref('')
function editMilestone(id: string, title: string) {
  editingMsId.value = id
  editingMsText.value = title
}
async function saveMilestone(goalId: string, msId: string) {
  const title = editingMsText.value.trim()
  if (title) await goalsStore.updateMilestone(goalId, msId, { title })
  editingMsId.value = null
}

const addingTaskMsId = ref<string | null>(null)
const newTaskText = ref('')
async function addTask(goalId: string, msId: string) {
  if (!newTaskText.value.trim()) return
  const text = newTaskText.value.trim()
  await goalsStore.addTaskToMilestone(goalId, msId, text)
  newTaskText.value = ''
  addingTaskMsId.value = null
  ui.showToast(`「${text}」を追加しました`)
}

function milestoneTasks(goalId: string, msId: string): Task[] {
  return tasksStore.tasks.filter(task => task.goalId === goalId && task.msId === msId)
}

async function toggleTask(task: Task) {
  await tasksStore.setStatus(task.id, task.done ? 'todo' : 'done')
}

async function changeTaskStatus(task: Task, event: Event) {
  const target = event.target instanceof HTMLSelectElement ? event.target : null
  const status = target?.value
  if (status !== 'todo' && status !== 'in_progress' && status !== 'done') return
  await tasksStore.setStatus(task.id, status as TaskStatus)
}

const editingTagGoalId = ref<string | null>(null)
const tagInput = ref('')
function startTagEdit(goal: Goal) {
  editingTagGoalId.value = goal.id
  tagInput.value = goal.tags.join(', ')
}
async function saveTags(goalId: string) {
  const tags = tagInput.value.split(/[,、，]/).map(tag => tag.trim()).filter(Boolean)
  await goalsStore.updateTags(goalId, tags)
  editingTagGoalId.value = null
}

function sectionGoals(type: Goal['type']): GoalWithProg[] {
  return type === 'short' ? goalsStore.shortGoals : goalsStore.longGoals
}

const SECTIONS: Array<{ type: Goal['type'], title: string, desc: string }> = [
  { type: 'short', title: '短期目標', desc: '3〜6ヶ月で達成したいこと' },
  { type: 'long', title: '長期目標', desc: '1年以上かけて目指すビジョン' },
]
</script>

<template>
  <div>
    <section v-for="section in SECTIONS" :key="section.type" class="goal-section">
      <div class="section-title">{{ section.title }}</div>
      <div class="section-desc">{{ section.desc }}</div>

      <article v-for="goal in sectionGoals(section.type)" :key="goal.id" class="goal-card">
        <div class="goal-head" :class="{ open: openGoalIds.has(goal.id) }" @click="toggleSet('goal', goal.id)">
          <span class="goal-dot" :class="{ done: goal.calcedProg >= 100 }" />
          <div class="goal-summary">
            <div class="goal-title" :class="{ done: goal.calcedProg >= 100 }">{{ goal.title }}{{ goal.calcedProg >= 100 ? ' 🎉' : '' }}</div>
            <div class="goal-meta">
              <span>期限: {{ goal.due || '未設定' }}</span>
              <span v-if="tasksStore.tasks.some(task => task.goalId === goal.id)">
                {{ goal.calcedProg }}% ({{ tasksStore.tasks.filter(task => task.goalId === goal.id && task.done).length }}/{{ tasksStore.tasks.filter(task => task.goalId === goal.id).length }})
              </span>
            </div>
          </div>
          <button class="goal-delete" type="button" @click.stop="removeGoal(goal)">🗑</button>
          <span class="arrow" :class="{ open: openGoalIds.has(goal.id) }">▶</span>
        </div>
        <div v-if="tasksStore.tasks.some(task => task.goalId === goal.id)" class="goal-progress">
          <span :class="{ done: goal.calcedProg >= 100 }" :style="{ width: `${Math.min(goal.calcedProg, 100)}%` }" />
        </div>

        <div v-if="openGoalIds.has(goal.id)" class="goal-content">
          <div v-if="goal.tags.length" class="tags">
            <span v-for="tag in goal.tags" :key="tag">#{{ tag }}</span>
          </div>
          <div v-if="editingTagGoalId === goal.id" class="tag-editor">
            <input v-model="tagInput" placeholder="英語, 学習" @keydown.enter="saveTags(goal.id)">
            <button type="button" @click="saveTags(goal.id)">保存</button>
          </div>
          <button v-else class="tag-edit" type="button" @click="startTagEdit(goal)">
            {{ goal.tags.length ? '✎ タグを編集' : '＋ タグを追加' }}
          </button>

          <div class="milestone-heading"><span>📍 マイルストーン</span><i /><small>{{ goal.milestones.length }}件</small></div>
          <div class="milestone-line">
            <div v-for="ms in goal.milestones" :key="ms.id" class="milestone-card">
              <div class="milestone-head" @click="toggleSet('milestone', ms.id)">
                <button class="ms-check" :class="{ done: ms.done }" type="button" @click.stop="goalsStore.updateMilestone(goal.id, ms.id, { done: !ms.done })">{{ ms.done ? '✓' : '' }}</button>
                <input
                  v-if="editingMsId === ms.id"
                  v-model="editingMsText"
                  autofocus
                  class="ms-title-input"
                  @click.stop
                  @blur="saveMilestone(goal.id, ms.id)"
                  @keydown.enter="saveMilestone(goal.id, ms.id)"
                  @keydown.escape="editingMsId = null"
                >
                <span v-else class="ms-title" :class="{ done: ms.done }">{{ ms.title }}</span>
                <span v-if="milestoneTasks(goal.id, ms.id).length" class="ms-count">
                  {{ milestoneTasks(goal.id, ms.id).filter(task => task.done).length }}/{{ milestoneTasks(goal.id, ms.id).length }}
                </span>
                <button type="button" class="ms-action" @click.stop="editMilestone(ms.id, ms.title)">✎</button>
                <button type="button" class="ms-action" @click.stop="goalsStore.removeMilestone(goal.id, ms.id)">🗑</button>
                <span class="arrow" :class="{ open: openMsIds.has(ms.id) }">▶</span>
              </div>
              <div v-if="milestoneTasks(goal.id, ms.id).length" class="ms-progress">
                <span :style="{ width: `${Math.round(milestoneTasks(goal.id, ms.id).filter(task => task.done).length / milestoneTasks(goal.id, ms.id).length * 100)}%` }" />
              </div>
              <div v-if="openMsIds.has(ms.id)" class="ms-content">
                <div v-for="task in milestoneTasks(goal.id, ms.id)" :key="task.id" class="ms-task" :class="{ done: task.done }">
                  <button class="task-check" :class="{ done: task.done }" type="button" @click="toggleTask(task)">{{ task.done ? '✓' : '' }}</button>
                  <span v-if="task.routine" class="routine">◷</span>
                  <span class="task-text" :class="{ done: task.done }">{{ task.text }}</span>
                  <select :value="task.status" @change="changeTaskStatus(task, $event)">
                    <option value="todo">未着手</option><option value="in_progress">進行中</option><option value="done">完了</option>
                  </select>
                  <button class="task-remove" type="button" @click="tasksStore.deleteTask(task.id)">✕</button>
                </div>
                <div v-if="addingTaskMsId === ms.id" class="inline-add">
                  <input v-model="newTaskText" autofocus placeholder="タスク名…" @keydown.enter="addTask(goal.id, ms.id)" @keydown.escape="addingTaskMsId = null">
                  <button type="button" @click="addTask(goal.id, ms.id)">追加</button>
                </div>
                <button v-else class="dashed" type="button" @click="addingTaskMsId = ms.id; newTaskText = ''">＋ タスクを追加</button>
              </div>
            </div>
          </div>

          <div v-if="addingMsGoalId === goal.id" class="inline-add add-ms">
            <input v-model="newMsText" autofocus placeholder="マイルストーン名…" @keydown.enter="addMilestone(goal.id)" @keydown.escape="addingMsGoalId = null">
            <button type="button" @click="addMilestone(goal.id)">追加</button>
          </div>
          <button v-else class="dashed add-ms" type="button" @click="addingMsGoalId = goal.id; newMsText = ''">＋ マイルストーンを追加</button>
        </div>
      </article>

      <div v-if="sectionGoals(section.type).length === 0" class="empty">{{ section.title }}がまだありません</div>
    </section>

    <Teleport to="body">
      <div v-if="showCreateModal" class="overlay" @click.self="showCreateModal = false">
        <div class="sheet">
          <div class="handle" /><div class="sheet-title">目標を追加</div>
          <label>目標タイトル</label><input v-model="createForm.title" autofocus placeholder="例：TOEIC 800点を取得する">
          <label>種別</label>
          <div class="type-buttons">
            <button v-for="item in [{ value: 'short', label: '短期目標' }, { value: 'long', label: '長期目標' }]" :key="item.value" :class="{ active: createForm.type === item.value }" type="button" @click="createForm.type = item.value as Goal['type']">{{ item.label }}</button>
          </div>
          <label>期限（任意）</label><input v-model="createForm.due" type="date">
          <div class="sheet-actions"><button type="button" class="cancel" @click="showCreateModal = false">キャンセル</button><button type="button" class="primary" :disabled="!createForm.title.trim()" @click="createGoal">追加</button></div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.goal-section{margin-bottom:18px}.section-title{font-size:10px;font-weight:700;color:#A8A29E;text-transform:uppercase;letter-spacing:.06em;margin-bottom:3px}.section-desc{font-size:11px;color:#A8A29E;margin-bottom:9px}.goal-card{margin-bottom:14px;border-radius:16px;box-shadow:0 2px 14px rgba(28,25,23,.07);background:white;overflow:hidden}.goal-head{display:flex;align-items:flex-start;gap:10px;padding:14px 15px;cursor:pointer;background:white}.goal-head.open{background:#FFE4C4}.goal-dot{width:9px;height:9px;border-radius:50%;background:#EA580C;margin-top:5px;flex-shrink:0}.goal-dot.done{background:#15803D}.goal-summary{flex:1;min-width:0}.goal-title{font-size:14px;font-weight:700;color:#1C1917;margin-bottom:3px}.goal-title.done{color:#A8A29E;text-decoration:line-through}.goal-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11px;color:#A8A29E}.goal-delete{border:none;background:rgba(244,63,94,.08);border-radius:9px;padding:4px 9px;font-size:11px;cursor:pointer;color:#DC2626}.arrow{font-size:10px;color:#A8A29E;display:inline-block;transition:.2s;flex-shrink:0;margin-top:4px}.arrow.open{transform:rotate(90deg)}.goal-progress{height:4px;background:rgba(91,95,239,.08)}.goal-progress span{display:block;height:100%;background:#EA580C;transition:width .4s}.goal-progress span.done{background:#15803D}.goal-content{padding:12px 15px 16px}.tags{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}.tags span{padding:3px 9px;border-radius:9px;font-size:10px;background:#FFE4C4;color:#EA580C;font-weight:600}.tag-edit{font-size:10px;color:#EA580C;background:none;border:none;padding:0;margin-bottom:10px;cursor:pointer;font-family:inherit}.tag-editor,.inline-add{display:flex;gap:6px;margin-bottom:10px}.tag-editor input,.inline-add input{flex:1;font-size:12px;padding:7px 10px;border-radius:9px;border:1.5px solid rgba(234,88,12,.27);background:#FFE4C4;color:#1C1917;font-family:inherit}.tag-editor button,.inline-add button{background:linear-gradient(135deg,#F97316,#EAB308);color:white;border:none;border-radius:9px;padding:6px 12px;font-size:11px;cursor:pointer;font-weight:700}.milestone-heading{display:flex;align-items:center;gap:8px;margin-bottom:9px}.milestone-heading span{font-size:11px;font-weight:700;color:#A8A29E;text-transform:uppercase;letter-spacing:.4px}.milestone-heading i{flex:1;height:.5px;background:rgba(234,88,12,.28)}.milestone-heading small{font-size:11px;color:#A8A29E}.milestone-line{margin-left:8px;border-left:2px solid rgba(234,88,12,.28);padding-left:11px}.milestone-card{margin-bottom:8px;border-radius:14px;box-shadow:0 2px 14px rgba(28,25,23,.07);overflow:hidden;background:white}.milestone-head{display:flex;align-items:center;gap:9px;padding:10px 13px;background:#FFE4C4;cursor:pointer}.ms-check{width:17px;height:17px;border-radius:5px;border:2px solid rgba(234,88,12,.28);background:transparent;flex-shrink:0;cursor:pointer;color:white;font-size:9px;padding:0}.ms-check.done{border-color:#15803D;background:#15803D}.ms-title{flex:1;font-size:13px;font-weight:600;color:#1C1917}.ms-title.done{color:#A8A29E;text-decoration:line-through}.ms-title-input{flex:1;border:none;border-bottom:1.5px solid #EA580C;background:transparent;font-size:13px;font-weight:600;color:#1C1917;outline:none;font-family:inherit}.ms-count{font-size:10px;color:#78716C;font-weight:600}.ms-action{border:none;background:transparent;cursor:pointer;font-size:12px;color:#A8A29E;padding:0 2px}.ms-progress{height:3px;background:rgba(91,95,239,.08)}.ms-progress span{display:block;height:100%;background:#EA580C}.ms-content{padding:9px 11px 11px}.ms-task{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:11px;background:rgba(91,95,239,.03);margin-bottom:4px}.ms-task.done{background:#BBF7D0;border:1px solid rgba(21,128,61,.2)}.task-check{width:16px;height:16px;border-radius:50%;border:2px solid rgba(234,88,12,.28);background:transparent;flex-shrink:0;color:white;font-size:8px;padding:0}.task-check.done{border-color:#15803D;background:#15803D}.routine{color:#0284C7}.task-text{flex:1;font-size:12px;color:#1C1917}.task-text.done{color:#A8A29E;text-decoration:line-through}.ms-task select{border:none;background:transparent;font-size:10px;color:#78716C;cursor:pointer;font-family:inherit;font-weight:600;max-width:66px}.task-remove{border:none;background:transparent;cursor:pointer;font-size:12px;color:#A8A29E;padding:0 2px}.dashed{display:block;width:100%;margin-top:5px;background:transparent;border:1.5px dashed rgba(234,88,12,.28);border-radius:9px;padding:6px 0;font-size:11px;cursor:pointer;color:#A8A29E;font-family:inherit}.add-ms{margin-top:9px;margin-left:8px;width:calc(100% - 8px)}.empty{text-align:center;padding:24px 0;color:#A8A29E;font-size:12px}.overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:250;display:flex;align-items:flex-end;justify-content:center}.sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-width:430px;padding:18px 18px 32px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 16px}.sheet-title{font-size:16px;font-weight:700;color:#1C1917;margin-bottom:16px}.sheet label{font-size:11px;font-weight:600;color:#A8A29E;display:block;margin:12px 0 5px}.sheet>input{width:100%;padding:10px 12px;border:none;background:#FFF3E0;border-radius:12px;font-size:13px;font-family:inherit;color:#1C1917;box-sizing:border-box}.type-buttons{display:flex;gap:8px}.type-buttons button{flex:1;padding:9px 0;border-radius:11px;font-size:12px;border:none;background:#FFE4C4;color:#78716C;cursor:pointer;font-family:inherit}.type-buttons button.active{background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.sheet-actions{display:flex;gap:8px;margin-top:18px}.sheet-actions button{border:none;border-radius:13px;padding:11px 16px;font-size:13px;font-family:inherit;cursor:pointer}.cancel{background:#FFE4C4;color:#78716C}.primary{flex:1;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.primary:disabled{background:rgba(91,95,239,.15);color:rgba(91,95,239,.4)}
</style>
