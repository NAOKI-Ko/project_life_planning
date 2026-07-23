<script setup lang="ts">
import AppPageHeader from '~/components/common/AppPageHeader.vue'
import { useLifeplanStore } from '~/stores/lifeplan'
import { useProfileStore } from '~/stores/profile'
import { useUiStore } from '~/stores/ui'
import { calcAge } from '~/utils/lifespan'
import { fromDateStr } from '~/utils/date'
import type { LifeGoal, Member } from '~/types'

definePageMeta({ layout: 'app' })
type View = 'overview' | 'simulator'
type Unit = 'days' | 'hours'
interface Stage { year: number, ages: Array<Member & { age: number | null }> }
interface SimModal { mode: 'add' | 'edit', memberId?: string, year?: number, eventId?: string }

const lifeplanStore = useLifeplanStore()
const profileStore = useProfileStore()
const ui = useUiStore()
const view = ref<View>('overview')
const unit = ref<Unit>('days')
const themeFilter = ref('all')
const showAdd = ref(false)
const nowYear = new Date().getFullYear()

const THEMES = ['キャリア', '家族', '旅行', '資産', '健康', '学習', '趣味', 'その他'] as const
const THEME_COL: Record<string, string> = { キャリア: '#EA580C', 家族: '#DC2626', 旅行: '#15803D', 資産: '#B45309', 健康: '#16A34A', 学習: '#D97706', 趣味: '#EC4899', その他: '#78716C' }
const THEME_ICON: Record<string, string> = { キャリア: '💼', 家族: '👨‍👩‍👧', 旅行: '✈️', 資産: '💰', 健康: '💪', 学習: '📚', 趣味: '🎨', その他: '⭐' }
const REL_EMOJI: Record<string, string> = { self: '😊', partner: '😍', child: '👶', parent: '👴', sibling: '🧑', other: '👤' }

onMounted(async () => { await Promise.all([profileStore.load(), lifeplanStore.load()]) })

const selfMember = computed(() => profileStore.selfMember ?? profileStore.members[0] ?? null)
const birth = computed(() => selfMember.value?.birth || profileStore.profile.birthDate || '1997-01-01')
const selfAge = computed(() => calcAge(birth.value))
const targetAge = computed(() => profileStore.profile.targetAge || 90)
const healthAge = computed(() => profileStore.profile.healthAge || 75)

function targetDate(age: number): Date {
  const result = fromDateStr(birth.value)
  result.setFullYear(result.getFullYear() + age)
  return result
}
const birthMs = computed(() => fromDateStr(birth.value).getTime())
const targetMs = computed(() => targetDate(targetAge.value).getTime())
const healthMs = computed(() => targetDate(healthAge.value).getTime())
const passedMs = computed(() => Math.max(0, Date.now() - birthMs.value))
const remainMs = computed(() => Math.max(0, targetMs.value - Date.now()))
const healthRemainMs = computed(() => Math.max(0, healthMs.value - Date.now()))
const consumedPct = computed(() => {
  const total = targetMs.value - birthMs.value
  return total <= 0 ? 100 : Math.min(100, Math.max(0, Math.round(passedMs.value / total * 100)))
})
function formatDuration(ms: number): string {
  if (ms <= 0) return unit.value === 'days' ? '0日' : '0時間'
  const value = unit.value === 'days' ? Math.floor(ms / 86400000) : Math.floor(ms / 3600000)
  return `${value.toLocaleString()}${unit.value === 'days' ? '日' : '時間'}`
}
const comparisonBars = computed(() => {
  const bars = [
    { label: '目標寿命まで', ms: remainMs.value, color: '#EA580C' },
    { label: '健康寿命まで', ms: healthRemainMs.value, color: '#15803D' },
    { label: 'これまで生きた時間', ms: passedMs.value, color: '#A8A29E' },
  ]
  const max = Math.max(1, ...bars.map(item => item.ms))
  return bars.map(item => ({ ...item, pct: Math.max(0, item.ms / max * 100) }))
})

function ageAt(member: Member, year: number): number | null {
  if (!member.birth) return null
  const age = year - fromDateStr(member.birth).getFullYear()
  return age < 0 ? null : age
}
const stages = computed<Stage[]>(() => Array.from({ length: 7 }, (_, index) => {
  const year = nowYear + index * 5 - (selfAge.value % 5)
  return { year, ages: profileStore.members.map(member => ({ ...member, age: ageAt(member, year) })) }
}))
const filteredGoals = computed(() => themeFilter.value === 'all' ? lifeplanStore.lifeGoals : lifeplanStore.lifeGoals.filter(goal => goal.theme === themeFilter.value))

const addForm = reactive({ text: '', theme: '旅行', targetYear: nowYear + 1 })
async function addLifeGoal() {
  if (!addForm.text.trim() || !selfMember.value) {
    if (!selfMember.value) ui.showToast('プロフィールで本人を設定してください')
    return
  }
  await lifeplanStore.addLifeGoal({ text: addForm.text.trim(), theme: addForm.theme, targetYear: addForm.targetYear, memberId: selfMember.value.id, done: false, doneYear: null })
  addForm.text = ''
  addForm.theme = '旅行'
  addForm.targetYear = nowYear + 1
  showAdd.value = false
}

function goProfile() {
  ui.setAccDeepLink('profile')
  ui.setTab('acc')
  navigateTo('/app/account')
}

const YEAR_W = 38
const ROW_H = 56
const LABEL_W = 82
const draggingId = ref<string | null>(null)
const simModal = ref<SimModal | null>(null)
const simForm = reactive({ text: '', theme: '旅行', targetYear: nowYear, memberId: '' })
const minYear = computed(() => Math.min(...profileStore.members.map(member => member.birth ? fromDateStr(member.birth).getFullYear() : nowYear), nowYear - 2))
const maxYear = computed(() => (selfMember.value?.birth ? fromDateStr(selfMember.value.birth).getFullYear() : nowYear) + targetAge.value)
const totalYears = computed(() => Math.max(10, maxYear.value - minYear.value + 1))
const chartWidth = computed(() => totalYears.value * YEAR_W)
const todayX = computed(() => (nowYear - minYear.value) * YEAR_W)
const yearTicks = computed(() => {
  const values: number[] = []
  for (let year = minYear.value; year <= maxYear.value; year += 10) values.push(year)
  return values
})
function memberGoals(memberId: string) { return lifeplanStore.lifeGoals.filter(goal => (goal.memberId || selfMember.value?.id) === memberId) }
function yearFromX(x: number): number { return minYear.value + Math.round(x / YEAR_W) }
function openSimAdd(event: MouseEvent, memberId: string) {
  const row = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (!row) return
  simModal.value = { mode: 'add', memberId, year: yearFromX(event.clientX - row.getBoundingClientRect().left) }
  syncSimForm()
}
function openSimEdit(goal: LifeGoal) { simModal.value = { mode: 'edit', eventId: goal.id }; syncSimForm() }
function syncSimForm() {
  const modal = simModal.value
  const existing = modal?.eventId ? lifeplanStore.lifeGoals.find(goal => goal.id === modal.eventId) : null
  simForm.text = existing?.text ?? ''
  simForm.theme = existing?.theme ?? '旅行'
  simForm.targetYear = existing?.targetYear ?? modal?.year ?? nowYear
  simForm.memberId = existing?.memberId ?? modal?.memberId ?? selfMember.value?.id ?? ''
}
async function dropGoal(event: DragEvent, memberId: string) {
  event.preventDefault()
  const row = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (!row || !draggingId.value) return
  await lifeplanStore.updateLifeGoal(draggingId.value, { targetYear: yearFromX(event.clientX - row.getBoundingClientRect().left), memberId })
  draggingId.value = null
}
async function saveSimGoal() {
  if (!simForm.text.trim() || !simForm.memberId || !simModal.value) return
  if (simModal.value.mode === 'add') {
    await lifeplanStore.addLifeGoal({ ...simForm, text: simForm.text.trim(), done: false, doneYear: null })
  } else if (simModal.value.eventId) {
    await lifeplanStore.updateLifeGoal(simModal.value.eventId, { ...simForm, text: simForm.text.trim() })
  }
  simModal.value = null
}
async function toggleSimDone() {
  if (simModal.value?.eventId) await lifeplanStore.toggleDone(simModal.value.eventId)
  simModal.value = null
}
async function removeSimGoal() {
  const id = simModal.value?.eventId
  if (!id) return
  const confirmed = await ui.confirmModal({ title: 'イベントを削除しますか？', message: 'この操作は取り消せません。' })
  if (confirmed) { await lifeplanStore.removeLifeGoal(id); simModal.value = null }
}
const editingSimGoal = computed(() => simModal.value?.eventId ? lifeplanStore.lifeGoals.find(goal => goal.id === simModal.value?.eventId) ?? null : null)
</script>

<template>
  <div class="page">
    <AppPageHeader title="ライフプラン" />
    <div class="view-tabs"><button v-for="item in [{ key: 'overview', label: '概要' }, { key: 'simulator', label: 'シミュレーター' }]" :key="item.key" :class="{ active: view === item.key }" type="button" @click="view = item.key as View">{{ item.label }}</button></div>

    <div v-if="view === 'overview'" class="scroll">
      <section class="card remaining-settings">
        <div class="card-heading"><strong>⏳ 人生の残り時間</strong><button type="button" @click="goProfile">プロフィールで設定 →</button></div>
        <div class="age-targets"><div><small>目標寿命</small><strong>{{ targetAge }}歳</strong></div><div><small>健康寿命目標</small><strong>{{ healthAge }}歳</strong></div></div>
        <div class="notice">※ 参考値です。実際の寿命を保証するものではありません。</div>
      </section>

      <section class="age-card">
        <div class="age-card-head"><div><small>あなたは今</small><strong>{{ selfAge }}歳</strong></div><div class="unit-tabs"><button v-for="item in [{ key: 'days', label: '日' }, { key: 'hours', label: '時間' }]" :key="item.key" :class="{ active: unit === item.key }" type="button" @click="unit = item.key as Unit">{{ item.label }}</button></div></div>
        <div class="time-grid"><div><small>目標まで</small><strong>{{ formatDuration(remainMs) }}</strong></div><div><small>健康寿命まで</small><strong>{{ formatDuration(healthRemainMs) }}</strong></div><div><small>生きた時間</small><strong>{{ formatDuration(passedMs) }}</strong></div></div>
      </section>

      <section class="card consumption"><strong class="section-heading">🥧 人生の消費率</strong><div class="consumption-body">
        <div class="ring"><svg width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="38.4" fill="none" stroke="rgba(91,95,239,.1)" stroke-width="9.6" /><circle cx="48" cy="48" r="38.4" fill="none" stroke="#EA580C" stroke-width="9.6" stroke-linecap="round" :stroke-dasharray="`${consumedPct / 100 * 241.27} 241.27`" transform="rotate(-90 48 48)" /><text x="48" y="54" text-anchor="middle" font-size="21" font-weight="700" fill="#1C1917">{{ consumedPct }}%</text></svg></div>
        <div class="ring-legend"><div><i style="background:#EA580C" /><span>消費した時間</span><b>{{ consumedPct }}%</b></div><div><i style="background:rgba(234,88,12,.2)" /><span>残りの時間</span><b>{{ 100 - consumedPct }}%</b></div><div><i style="background:#15803D" /><span>🟢 健康寿命目標</span></div></div>
      </div></section>

      <section class="card comparison"><strong class="section-heading">📊 残り時間の比較</strong><div v-for="bar in comparisonBars" :key="bar.label" class="bar-row"><div><span>{{ bar.label }}</span><b :style="{ color: bar.color }">{{ formatDuration(bar.ms) }}</b></div><div class="bar"><i :style="{ width: `${bar.pct}%`, background: bar.color }" /></div></div></section>

      <section class="card family"><div class="card-heading"><strong>👨‍👩‍👧 家族メンバー</strong><button type="button" @click="goProfile">プロフィールで編集 →</button></div><div class="member-list"><div v-for="member in profileStore.members" :key="member.id"><span :class="{ self: member.rel === 'self' }">{{ REL_EMOJI[member.rel] ?? '👤' }}</span><strong>{{ member.name }}</strong><small>{{ member.birth ? `${calcAge(member.birth)}歳` : '—' }}</small></div></div></section>

      <section class="card age-table"><strong class="section-heading">📅 年齢対照表</strong><table><thead><tr><th>年</th><th v-for="member in profileStore.members" :key="member.id" :class="{ self: member.rel === 'self' }">{{ member.name }}</th></tr></thead><tbody><tr v-for="stage in stages" :key="stage.year" :class="{ current: stage.year === nowYear }"><td>{{ stage.year }}{{ stage.year === nowYear ? ' 👈' : '' }}</td><td v-for="member in stage.ages" :key="member.id" :class="{ self: member.rel === 'self', future: member.age === null }">{{ member.age === null ? '—' : `${member.age}歳` }}</td></tr></tbody></table></section>

      <section class="card wishes">
        <div class="card-heading"><strong>🌟 生涯でやりたいこと</strong><button class="round-add" type="button" @click="showAdd = !showAdd">＋</button></div>
        <div class="theme-filters"><button v-for="theme in ['all', ...THEMES]" :key="theme" :class="{ active: themeFilter === theme }" :style="themeFilter === theme ? { background: THEME_COL[theme] ?? '#EA580C' } : {}" type="button" @click="themeFilter = theme">{{ theme === 'all' ? 'すべて' : theme }}</button></div>
        <div v-if="showAdd" class="inline-add"><input v-model="addForm.text" placeholder="やりたいことを入力…"><div><select v-model="addForm.theme"><option v-for="theme in THEMES" :key="theme">{{ theme }}</option></select><input v-model.number="addForm.targetYear" type="number" :min="nowYear" max="2100"></div><div><button type="button" @click="showAdd = false">キャンセル</button><button type="button" :disabled="!addForm.text.trim()" @click="addLifeGoal">追加</button></div></div>
        <template v-for="stage in stages" :key="stage.year"><div v-if="filteredGoals.some(goal => goal.targetYear >= stage.year && goal.targetYear < stage.year + 5)" class="wish-stage"><div class="stage-title"><i /><strong>{{ stage.year }}年〜</strong><span v-if="stage.ages.find(member => member.rel === 'self')?.age !== null">（自分{{ stage.ages.find(member => member.rel === 'self')?.age }}歳）</span><b /></div><div class="wish-list"><div v-for="goal in filteredGoals.filter(item => item.targetYear >= stage.year && item.targetYear < stage.year + 5)" :key="goal.id" :class="{ done: goal.done }"><button class="wish-check" :class="{ done: goal.done }" :style="{ borderColor: goal.done ? '#15803D' : THEME_COL[goal.theme] }" type="button" @click="lifeplanStore.toggleDone(goal.id)">{{ goal.done ? '✓' : '' }}</button><div><strong :class="{ done: goal.done }">{{ goal.text }}</strong><p><span :style="{ background: THEME_COL[goal.theme] }">{{ THEME_ICON[goal.theme] }} {{ goal.theme }}</span><small>{{ goal.targetYear }}年目標</small><small v-if="goal.done && goal.doneYear" class="achieved">✓ {{ goal.doneYear }}年達成🎉</small></p></div><button class="wish-remove" type="button" @click="lifeplanStore.removeLifeGoal(goal.id)">×</button></div></div></div></template>
      </section>
    </div>

    <div v-else class="scroll simulator">
      <div class="sim-instructions">📍 横にスクロール・タイムラインの空欄をタップで追加・アイコンをドラッグして年を変更できます</div>
      <div v-if="!profileStore.members.length" class="no-members">プロフィールでメンバーを追加してください</div>
      <div v-else class="sim-scroll"><div class="sim-chart" :style="{ minWidth: `${LABEL_W + chartWidth}px` }">
        <div class="sim-header"><div class="sticky sim-person" :style="{ width: `${LABEL_W}px` }">人物</div><div class="sim-years" :style="{ width: `${chartWidth}px` }"><span v-for="year in yearTicks" :key="year" :style="{ left: `${(year - minYear) * YEAR_W}px` }">{{ year }}</span></div></div>
        <i class="today-line" :style="{ left: `${LABEL_W + todayX}px` }" />
        <div v-for="member in profileStore.members" :key="member.id" class="sim-row" :style="{ height: `${ROW_H}px` }"><div class="sticky person-label" :style="{ width: `${LABEL_W}px` }"><span>{{ REL_EMOJI[member.rel] ?? '👤' }}</span><strong>{{ member.name }}</strong></div><div class="sim-timeline" :style="{ width: `${chartWidth}px` }" @click="openSimAdd($event, member.id)" @dragover.prevent @drop="dropGoal($event, member.id)"><i /><button v-for="goal in memberGoals(member.id)" :key="goal.id" draggable="true" :class="{ done: goal.done }" :style="{ left: `${(goal.targetYear - minYear) * YEAR_W - 15}px`, background: goal.done ? '#15803D' : THEME_COL[goal.theme] }" type="button" @dragstart.stop="draggingId = goal.id" @click.stop="openSimEdit(goal)">{{ goal.done ? '✓' : THEME_ICON[goal.theme] }}</button></div></div>
      </div></div>
      <div class="sim-legend"><span v-for="theme in THEMES" :key="theme">{{ THEME_ICON[theme] }} <small>{{ theme }}</small></span></div>
    </div>

    <Teleport to="body">
      <div v-if="simModal" class="overlay" @click.self="simModal = null"><div class="sheet"><div class="handle" /><div class="sheet-title">{{ simModal.mode === 'add' ? 'イベントを追加' : 'イベントを編集' }}</div><input v-model="simForm.text" autofocus placeholder="やりたいこと・イベント名"><div class="two"><select v-model="simForm.theme"><option v-for="theme in THEMES" :key="theme">{{ theme }}</option></select><input v-model.number="simForm.targetYear" type="number"></div><label>対象の人物</label><select v-model="simForm.memberId"><option v-for="member in profileStore.members" :key="member.id" :value="member.id">{{ member.name }}</option></select><button v-if="editingSimGoal" class="toggle-done" :class="{ done: editingSimGoal.done }" type="button" @click="toggleSimDone">{{ editingSimGoal.done ? '未達成にする' : '✓ 達成済みにする' }}</button><div class="sheet-actions"><button v-if="editingSimGoal" class="delete" type="button" @click="removeSimGoal">削除</button><button type="button" class="cancel" @click="simModal = null">キャンセル</button><button type="button" class="save" :disabled="!simForm.text.trim()" @click="saveSimGoal">保存</button></div></div></div>
    </Teleport>
  </div>
</template>

<style scoped>
.page{display:flex;flex-direction:column;height:100%;background:#FFF8F0;overflow:hidden}.view-tabs{display:flex;background:#FFE4C4;border-radius:12px;padding:3px;margin:0 14px 10px;gap:2px;flex-shrink:0}.view-tabs button{flex:1;padding:7px 0;font-size:12px;border:none;background:transparent;border-radius:9px;color:#A8A29E;cursor:pointer;font-family:inherit}.view-tabs button.active{background:white;color:#EA580C;font-weight:700;box-shadow:0 2px 6px rgba(91,95,239,.15)}.scroll{flex:1;overflow-y:auto;padding:4px 14px 40px}.card{padding:14px;background:white;box-shadow:0 2px 14px rgba(28,25,23,.07);border-radius:18px;margin-bottom:12px}.card-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:11px}.card-heading strong,.section-heading{font-size:13px;font-weight:700;color:#1C1917}.card-heading button{font-size:11px;color:#EA580C;background:none;border:none;cursor:pointer;font-family:inherit;font-weight:700}.age-targets{display:flex;gap:8px;margin-bottom:10px}.age-targets>div{flex:1;padding:9px 10px;background:#FFE4C4;border-radius:11px}.age-targets>div:last-child{background:#BBF7D0}.age-targets small{display:block;font-size:9px;color:#A8A29E;margin-bottom:2px}.age-targets strong{font-size:14px;color:#EA580C}.age-targets>div:last-child strong{color:#15803D}.notice{font-size:10px;color:#A8A29E;padding:6px 8px;background:#FFE4C4;border-radius:9px}.age-card{padding:14px;background:linear-gradient(135deg,#F97316,#EAB308);border-radius:18px;margin-bottom:12px;color:white}.age-card-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.age-card-head small{display:block;font-size:11px;opacity:.85}.age-card-head strong{font-size:28px;font-weight:800}.unit-tabs{display:flex;background:rgba(255,255,255,.2);border-radius:10px;padding:2px;gap:2px}.unit-tabs button{padding:5px 11px;border-radius:8px;font-size:11px;border:none;background:transparent;color:white;font-family:inherit}.unit-tabs button.active{background:white;color:#EA580C;font-weight:700}.time-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.time-grid div{padding:9px 7px;background:rgba(255,255,255,.18);border-radius:11px;min-width:0}.time-grid small{display:block;font-size:9px;opacity:.85;margin-bottom:3px}.time-grid strong{font-size:12px;font-weight:700;overflow-wrap:anywhere}.consumption .section-heading,.comparison .section-heading,.age-table .section-heading{display:block;margin-bottom:13px}.consumption-body{display:flex;align-items:center;gap:18px}.ring{flex-shrink:0}.ring-legend{flex:1;display:flex;flex-direction:column;gap:8px}.ring-legend div{display:flex;align-items:center;gap:7px}.ring-legend i{width:9px;height:9px;border-radius:50%}.ring-legend span{font-size:11px;color:#78716C;flex:1}.ring-legend b{font-size:11px;color:#1C1917}.bar-row{margin-bottom:11px}.bar-row>div:first-child{display:flex;justify-content:space-between;margin-bottom:4px}.bar-row span{font-size:11px;color:#78716C}.bar-row b{font-size:11px}.bar{height:9px;background:rgba(91,95,239,.08);border-radius:99px;overflow:hidden}.bar i{display:block;height:100%;border-radius:99px}.member-list{display:flex;gap:10px;flex-wrap:wrap}.member-list>div{display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 11px;background:#FFE4C4;border-radius:14px;min-width:62px}.member-list span{width:38px;height:38px;border-radius:50%;background:white;display:flex;align-items:center;justify-content:center;font-size:17px}.member-list span.self{background:linear-gradient(135deg,#F97316,#EAB308)}.member-list strong{font-size:11px;color:#1C1917}.member-list small{font-size:10px;color:#A8A29E}.age-table{overflow-x:auto}.age-table table{width:100%;border-collapse:collapse;font-size:11px}.age-table thead{background:#FFE4C4}.age-table th,.age-table td{padding:6px 9px;text-align:center;white-space:nowrap}.age-table th:first-child,.age-table td:first-child{text-align:left;color:#78716C}.age-table th{color:#A8A29E}.age-table .self{color:#EA580C;font-weight:700}.age-table tr.current{background:#FFE4C4}.age-table .future{color:rgba(91,95,239,.25)}.round-add{width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#F97316,#EAB308)!important;color:white!important}.theme-filters{display:flex;gap:5px;overflow-x:auto;margin-bottom:11px;padding-bottom:2px}.theme-filters button{padding:4px 11px;border-radius:12px;font-size:10px;border:none;background:#FFE4C4;color:#78716C;white-space:nowrap;font-family:inherit}.theme-filters button.active{color:white;font-weight:700}.inline-add{padding:11px;background:#FFE4C4;border-radius:12px;margin-bottom:11px;display:flex;flex-direction:column;gap:7px}.inline-add input,.inline-add select{padding:8px 10px;border:none;border-radius:9px;font-size:12px;background:white;font-family:inherit;box-sizing:border-box;min-width:0}.inline-add>input{width:100%}.inline-add>div{display:flex;gap:7px}.inline-add select,.inline-add>div input{flex:1}.inline-add button{flex:1;padding:8px 0;background:white;border:none;border-radius:9px;color:#78716C;font-family:inherit}.inline-add button:last-child{background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.inline-add button:disabled{background:rgba(91,95,239,.15);color:rgba(91,95,239,.4)}.wish-stage{margin-bottom:11px}.stage-title{display:flex;align-items:center;gap:8px;margin-bottom:7px}.stage-title>i{width:8px;height:8px;border-radius:50%;background:#EA580C}.stage-title strong{font-size:11px;color:#1C1917}.stage-title span{font-size:10px;color:#A8A29E}.stage-title b{flex:1;height:.5px;background:rgba(234,88,12,.28)}.wish-list{padding-left:16px;display:flex;flex-direction:column;gap:5px}.wish-list>div{display:flex;align-items:center;gap:8px;padding:9px 11px;border-radius:12px;background:rgba(234,88,12,.04)}.wish-list>div.done{background:#BBF7D0}.wish-check{width:17px;height:17px;border-radius:5px;border:2px solid;background:white;color:white;padding:0}.wish-check.done{background:#15803D}.wish-list>div>div{flex:1}.wish-list strong{font-size:12px;color:#1C1917}.wish-list strong.done{color:#A8A29E;text-decoration:line-through}.wish-list p{display:flex;gap:6px;margin:2px 0 0;align-items:center}.wish-list p span{font-size:9px;padding:1px 7px;border-radius:7px;color:white;font-weight:700}.wish-list p small{font-size:9px;color:#A8A29E}.wish-list p .achieved{color:#15803D;font-weight:700}.wish-remove{background:none;border:none;color:#A8A29E;font-size:13px}.simulator{padding-top:4px}.sim-instructions{font-size:11px;color:#A8A29E;margin-bottom:10px;line-height:1.6}.no-members{text-align:center;padding:40px;color:#A8A29E;font-size:12px}.sim-scroll{overflow-x:auto;border-radius:16px;background:white;box-shadow:0 2px 14px rgba(28,25,23,.07);padding-bottom:4px}.sim-chart{position:relative}.sim-header{display:flex;height:32px;background:#FFF3E0;border-radius:16px 16px 0 0}.sticky{position:sticky;left:0;z-index:4;flex-shrink:0}.sim-person{background:#FFF3E0;display:flex;align-items:center;padding:0 10px;font-size:10px;font-weight:700}.sim-years{position:relative;flex-shrink:0}.sim-years span{position:absolute;top:0;height:32px;display:flex;align-items:center;font-size:10px;color:#78716C;font-weight:600;padding-left:3px;border-left:1px solid rgba(28,25,23,.06)}.today-line{position:absolute;top:32px;bottom:0;width:2px;background:#EA580C;box-shadow:0 0 6px rgba(234,88,12,.53);z-index:1}.sim-row{display:flex}.person-label{background:white;padding:0 10px;display:flex;align-items:center;gap:5px;overflow:hidden}.person-label span{font-size:14px}.person-label strong{font-size:11px;color:#1C1917;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sim-timeline{position:relative;flex-shrink:0;cursor:pointer}.sim-timeline>i{position:absolute;top:50%;left:0;right:0;height:1px;background:rgba(28,25,23,.06)}.sim-timeline button{position:absolute;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:50%;border:2.5px solid white;box-shadow:0 2px 7px rgba(0,0,0,.2);display:flex;align-items:center;justify-content:center;font-size:14px;cursor:grab;z-index:2}.sim-legend{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}.sim-legend span{font-size:12px}.sim-legend small{font-size:10px;color:#78716C}.overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:260;display:flex;align-items:flex-end;justify-content:center}.sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-width:430px;padding:18px 18px 32px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 16px}.sheet-title{font-size:15px;font-weight:700;color:#1C1917;margin-bottom:14px}.sheet input,.sheet select{width:100%;padding:9px 12px;border:none;background:#FFF3E0;border-radius:11px;font-size:12px;font-family:inherit;box-sizing:border-box;margin-bottom:12px}.sheet .two{display:flex;gap:8px}.sheet .two input{width:90px}.sheet label{font-size:11px;font-weight:600;color:#A8A29E;display:block;margin-bottom:5px}.toggle-done{width:100%;padding:10px 0;background:#BBF7D0;color:#15803D;border:none;border-radius:12px;font-size:12px;font-weight:700;margin-bottom:10px}.toggle-done.done{background:#FFE4C4;color:#EA580C}.sheet-actions{display:flex;gap:8px}.sheet-actions button{padding:11px 16px;border:none;border-radius:13px;font-size:13px;font-family:inherit}.sheet-actions .delete{background:#FECACA;color:#DC2626;font-weight:600}.sheet-actions .cancel{background:#FFF3E0;color:#78716C}.sheet-actions .save{flex:1;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.sheet-actions .save:disabled{background:rgba(91,95,239,.15);color:rgba(91,95,239,.4)}
</style>
