<script setup lang="ts">
import { useLifeplanStore } from '~/stores/lifeplan'
import { useProfileStore } from '~/stores/profile'
import { useUiStore } from '~/stores/ui'
import {
  calcAge,
  remainingDays,
  remainingHours,
  passedPct,
  fmtNumber,
} from '~/utils/lifespan'
import type { LifeGoal, Member, Relation } from '~/types'

definePageMeta({ layout: 'app' })

type Tab = 'overview' | 'simulator'
type Unit = 'days' | 'hours'

interface TabOption {
  key: Tab
  label: string
}

interface UnitOption {
  key: Unit
  label: string
}

interface Stage {
  year: number
  label: string
  goals: LifeGoal[]
}

const lifeplanStore = useLifeplanStore()
const profileStore = useProfileStore()
const ui = useUiStore()

const tab = ref<Tab>('overview')
const unit = ref<Unit>('days')
const filterTheme = ref('すべて')
const yearView = ref(new Date().getFullYear())
const showModal = ref(false)
const editingGoal = ref<LifeGoal | null>(null)
const simScrollRef = ref<HTMLElement | null>(null)
const draggingGoalId = ref<string | null>(null)

const goalForm = reactive({
  text: '',
  theme: 'その他',
  targetYear: new Date().getFullYear() + 5,
  memberId: '',
  done: false,
})

const TAB_OPTIONS: TabOption[] = [
  { key: 'overview', label: '概要' },
  { key: 'simulator', label: 'シミュレーター' },
]

const UNIT_OPTIONS: UnitOption[] = [
  { key: 'days', label: '日数' },
  { key: 'hours', label: '時間数' },
]

const THEMES = [
  'すべて',
  'キャリア',
  '家族',
  '旅行',
  '資産',
  '健康',
  '学習',
  '趣味',
  'その他',
] as const

const THEME_COL: Record<string, string> = {
  キャリア: '#EA580C',
  家族: '#DC2626',
  旅行: '#15803D',
  資産: '#B45309',
  健康: '#16A34A',
  学習: '#D97706',
  趣味: '#EC4899',
  その他: '#78716C',
}

const THEME_ICON: Record<string, string> = {
  キャリア: '💼',
  家族: '👨‍👩‍👧',
  旅行: '✈️',
  資産: '💰',
  健康: '💪',
  学習: '📚',
  趣味: '🎨',
  その他: '⭐',
}

const REL_EMOJI: Record<string, string> = {
  self: '😊',
  partner: '😍',
  child: '👶',
  parent: '👴',
  sibling: '🧑',
  other: '👤',
}

const REL_LABELS: Record<Relation, string> = {
  self: '本人',
  partner: 'パートナー',
  child: 'お子さん',
  parent: '親',
  sibling: '兄弟姉妹',
  other: 'その他',
}

const YEAR_W = 52
const AGE_TABLE_STEPS = 7

const birth = computed(() => profileStore.profile.birthDate)
const targetAge = computed(() => profileStore.profile.targetAge)
const healthAge = computed(() => profileStore.profile.healthAge)
const remainingValue = computed(() =>
  unit.value === 'days'
    ? fmtNumber(remainingDays(birth.value, targetAge.value))
    : fmtNumber(remainingHours(birth.value, targetAge.value)),
)
const pct = computed(() => passedPct(birth.value, targetAge.value))
const myAge = computed(() => calcAge(birth.value))

const filteredGoals = computed(() =>
  lifeplanStore.lifeGoals.filter(
    goal => filterTheme.value === 'すべて' || goal.theme === filterTheme.value,
  ),
)

const stages = computed<Stage[]>(() => {
  const currentYear = new Date().getFullYear()
  return Array.from({ length: 7 }, (_, i) => {
    const year = currentYear + i * 5
    const goals = filteredGoals.value.filter(
      goal => goal.targetYear >= year && goal.targetYear < year + 5,
    )
    return {
      year,
      label: `${year}〜${year + 4}年`,
      goals,
    }
  })
})

const ageTableYears = computed(() => {
  const currentYear = new Date().getFullYear()
  return Array.from(
    { length: AGE_TABLE_STEPS },
    (_, i) => currentYear + (i - 2) * 5,
  )
})

function memberAgeAt(member: Member, year: number): number | null {
  if (!member.birth) return null
  const birthYear = new Date(member.birth).getFullYear()
  const age = year - birthYear
  return age < 0 ? null : age
}

function openAddModal(memberId?: string) {
  editingGoal.value = null
  goalForm.text = ''
  goalForm.theme = 'その他'
  goalForm.targetYear = new Date().getFullYear() + 5
  goalForm.memberId = memberId ?? profileStore.selfMember?.id ?? ''
  goalForm.done = false
  showModal.value = true
}

function openEditModal(goal: LifeGoal) {
  editingGoal.value = goal
  goalForm.text = goal.text
  goalForm.theme = goal.theme
  goalForm.targetYear = goal.targetYear
  goalForm.memberId = goal.memberId
  goalForm.done = goal.done
  showModal.value = true
}

async function handleSaveGoal() {
  if (!goalForm.text.trim()) return
  if (!goalForm.memberId && profileStore.selfMember) {
    goalForm.memberId = profileStore.selfMember.id
  }
  if (!goalForm.memberId) {
    ui.showToast('⚠️ 先にプロフィールでメンバーを設定してください')
    return
  }

  if (editingGoal.value) {
    await lifeplanStore.updateLifeGoal(editingGoal.value.id, {
      text: goalForm.text.trim(),
      theme: goalForm.theme,
      targetYear: Number(goalForm.targetYear),
      memberId: goalForm.memberId,
    })
    ui.showToast('✏️ 目標を更新しました')
  } else {
    await lifeplanStore.addLifeGoal({
      text: goalForm.text.trim(),
      theme: goalForm.theme,
      targetYear: Number(goalForm.targetYear),
      memberId: goalForm.memberId,
      done: false,
      doneYear: null,
    })
    ui.showToast('🎯 ライフゴールを追加しました')
  }
  showModal.value = false
}

async function handleDeleteGoal() {
  if (!editingGoal.value) return
  if (!confirm('このライフゴールを削除しますか？')) return
  await lifeplanStore.removeLifeGoal(editingGoal.value.id)
  showModal.value = false
  ui.showToast('🗑️ 削除しました')
}

const simYears = computed(() => {
  const currentYear = new Date().getFullYear()
  const self = profileStore.selfMember
  const birthYears = profileStore.members.map(member =>
    member.birth ? new Date(member.birth).getFullYear() : currentYear,
  )
  const minYear = Math.min(...birthYears, currentYear - 2)
  const maxYear = self?.birth
    ? new Date(self.birth).getFullYear() + targetAge.value
    : currentYear + 50
  return Array.from(
    { length: Math.max(1, maxYear - minYear + 1) },
    (_, i) => minYear + i,
  )
})

const todayX = computed(() => {
  const currentYear = new Date().getFullYear()
  const idx = simYears.value.indexOf(currentYear)
  return Math.max(0, idx) * YEAR_W
})

function scrollSimToToday() {
  if (!simScrollRef.value) return
  const center = todayX.value - simScrollRef.value.clientWidth / 2
  simScrollRef.value.scrollLeft = Math.max(0, center)
}

onMounted(async () => {
  await Promise.all([
    profileStore.load(),
    lifeplanStore.load(),
  ])
  await nextTick()
  scrollSimToToday()
})

function memberGoals(memberId: string): LifeGoal[] {
  return lifeplanStore.lifeGoals.filter(goal => goal.memberId === memberId)
}

function goalX(targetYear: number): number {
  const idx = simYears.value.indexOf(targetYear)
  return idx !== -1 ? idx * YEAR_W : 0
}

function onDragStart(goalId: string) {
  draggingGoalId.value = goalId
}

async function onDrop(year: number, memberId: string) {
  if (!draggingGoalId.value) return
  await lifeplanStore.updateLifeGoal(draggingGoalId.value, {
    targetYear: year,
    memberId,
  })
  draggingGoalId.value = null
}

function goToProfile() {
  ui.setTab('acc')
  navigateTo('/app/account')
}

function themeColor(theme: string): string {
  return THEME_COL[theme] ?? '#78716C'
}

function themeIcon(theme: string): string {
  return THEME_ICON[theme] ?? '⭐'
}

function remainingForUnit(age: number): string {
  const value = unit.value === 'days'
    ? remainingDays(birth.value, age)
    : remainingHours(birth.value, age)
  return fmtNumber(value)
}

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
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%;background:#FFF8F0">
    <div
      style="display:flex;gap:2px;padding:10px 16px 0;
        background:white;border-bottom:1px solid #F5F5F4;flex-shrink:0"
    >
      <button
        v-for="item in TAB_OPTIONS"
        :key="item.key"
        :style="{
          flex: 1,
          padding: '8px 0',
          border: 'none',
          borderBottom: tab === item.key ? '2px solid #EA580C' : '2px solid transparent',
          background: 'none',
          color: tab === item.key ? '#EA580C' : '#A8A29E',
          fontSize: '13px',
          fontWeight: tab === item.key ? '700' : '400',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }"
        type="button"
        @click="tab = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <div
      v-if="tab === 'overview'"
      style="flex:1;overflow-y:auto;padding:16px;
        display:flex;flex-direction:column;gap:16px"
    >
      <div
        style="background:linear-gradient(135deg,#F97316,#EAB308);
          border-radius:20px;padding:20px;color:white;
          position:relative;overflow:hidden;margin-bottom:14px"
      >
        <div
          style="position:absolute;top:-40px;right:-40px;width:160px;
            height:160px;border-radius:50%;background:rgba(255,255,255,.1)"
        />
        <div
          style="position:absolute;bottom:20px;left:-30px;width:100px;
            height:100px;border-radius:50%;background:rgba(255,255,255,.07)"
        />

        <div style="position:relative;z-index:1">
          <div style="font-size:11px;opacity:.85;margin-bottom:10px;font-weight:600">
            🕐 人生の残り時間
          </div>

          <div v-if="!birth">
            <div style="font-size:13px;opacity:.9;margin-bottom:12px">
              プロフィールを設定してください
            </div>
            <button
              style="padding:9px 18px;border-radius:12px;border:none;
                background:rgba(255,255,255,.25);color:white;
                font-size:12px;font-weight:700;cursor:pointer;font-family:inherit"
              type="button"
              @click="goToProfile"
            >
              プロフィールで設定 →
            </button>
          </div>

          <div v-else>
            <div
              style="display:flex;align-items:baseline;gap:6px;margin-bottom:6px"
            >
              <div style="font-size:38px;font-weight:800;line-height:1">
                {{ remainingValue }}
              </div>
              <div style="font-size:14px;opacity:.85">
                {{ unit === 'days' ? '日' : '時間' }}
              </div>
            </div>

            <div style="display:flex;gap:6px;margin-bottom:14px">
              <button
                v-for="item in UNIT_OPTIONS"
                :key="item.key"
                :style="{
                  padding: '4px 12px',
                  borderRadius: '20px',
                  border: 'none',
                  background: unit === item.key
                    ? 'rgba(255,255,255,.35)'
                    : 'rgba(255,255,255,.15)',
                  color: 'white',
                  fontSize: '11px',
                  fontWeight: unit === item.key ? '700' : '400',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="unit = item.key"
              >
                {{ item.label }}
              </button>
            </div>

            <div
              style="display:flex;justify-content:space-between;
                font-size:11px;opacity:.85;margin-bottom:5px"
            >
              <span>人生の消費率</span>
              <span>{{ pct }}%（{{ myAge }}歳）</span>
            </div>
            <div
              style="height:7px;background:rgba(255,255,255,.25);
                border-radius:99px;overflow:hidden;margin-bottom:14px"
            >
              <div
                :style="{
                  height: '100%',
                  width: pct + '%',
                  background: 'white',
                  borderRadius: '99px',
                  transition: 'width .6s',
                }"
              />
            </div>

            <div style="display:flex;flex-direction:column;gap:6px">
              <div
                v-for="item in [
                  { label: '目標寿命まで', age: targetAge, color: 'rgba(255,255,255,.9)' },
                  { label: '健康寿命まで', age: healthAge, color: 'rgba(255,255,255,.55)' },
                ]"
                :key="item.label"
              >
                <div
                  style="display:flex;justify-content:space-between;
                    font-size:10px;margin-bottom:3px;opacity:.85"
                >
                  <span>{{ item.label }}</span>
                  <span style="font-weight:700">
                    {{ remainingForUnit(item.age) }}
                    {{ unit === 'days' ? '日' : '時間' }}
                  </span>
                </div>
                <div
                  style="height:5px;background:rgba(255,255,255,.2);
                    border-radius:99px;overflow:hidden"
                >
                  <div
                    :style="{
                      height: '100%',
                      width: Math.max(0, 100 - passedPct(birth, item.age)) + '%',
                      background: item.color,
                      borderRadius: '99px',
                    }"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="profileStore.members.length > 0"
        style="background:white;border-radius:16px;padding:16px;
          box-shadow:0 2px 8px rgba(0,0,0,.06)"
      >
        <div style="font-size:14px;font-weight:700;color:#1C1917;margin-bottom:12px">
          👨‍👩‍👧 家族・メンバー
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <div
            v-for="member in profileStore.members"
            :key="member.id"
            style="display:flex;flex-direction:column;align-items:center;gap:4px"
          >
            <div
              style="width:44px;height:44px;border-radius:50%;
                background:linear-gradient(135deg,#F97316,#EAB308);
                display:flex;align-items:center;justify-content:center;
                font-size:18px"
            >
              {{ REL_EMOJI[member.rel] ?? '👤' }}
            </div>
            <div style="font-size:11px;font-weight:600;color:#1C1917">
              {{ member.name }}
            </div>
            <div style="font-size:10px;color:#A8A29E">
              {{ REL_LABELS[member.rel] }}
            </div>
            <div
              v-if="member.birth"
              style="font-size:10px;color:#A8A29E"
            >
              {{ calcAge(member.birth) }}歳
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="profileStore.members.length > 0 && birth"
        style="background:white;border-radius:16px;padding:16px;
          box-shadow:0 2px 8px rgba(0,0,0,.06)"
      >
        <div style="font-size:14px;font-weight:700;color:#1C1917;margin-bottom:12px">
          📅 年齢対照表
        </div>
        <div style="overflow-x:auto">
          <table style="width:100%;border-collapse:collapse;font-size:12px">
            <thead>
              <tr>
                <th style="text-align:left;padding:6px 8px;color:#A8A29E;font-weight:600">
                  名前
                </th>
                <th
                  v-for="year in ageTableYears"
                  :key="year"
                  :style="{
                    padding: '6px 8px',
                    textAlign: 'center',
                    color: year === new Date().getFullYear() ? '#EA580C' : '#A8A29E',
                    fontWeight: year === new Date().getFullYear() ? '700' : '600',
                  }"
                >
                  {{ year }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="member in profileStore.members"
                :key="member.id"
              >
                <td style="padding:6px 8px;font-weight:600;color:#1C1917">
                  {{ member.name }}
                </td>
                <td
                  v-for="year in ageTableYears"
                  :key="year"
                  :style="{
                    padding: '6px 8px',
                    textAlign: 'center',
                    color: year === new Date().getFullYear() ? '#EA580C' : '#78716C',
                    fontWeight: year === new Date().getFullYear() ? '700' : '400',
                    background: year === new Date().getFullYear()
                      ? '#FFF3E0' : 'transparent',
                  }"
                >
                  {{ memberAgeAt(member, year) ?? '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div style="font-size:14px;font-weight:700;color:#1C1917;margin-bottom:10px">
          🌟 生涯でやりたいこと
        </div>
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:14px">
          <button
            v-for="theme in THEMES"
            :key="theme"
            :style="{
              padding: '5px 12px',
              borderRadius: '20px',
              border: '1.5px solid',
              borderColor: filterTheme === theme
                ? '#EA580C' : 'rgba(234,88,12,.2)',
              background: filterTheme === theme ? '#EA580C' : 'white',
              color: filterTheme === theme ? 'white' : '#78716C',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
              fontFamily: 'inherit',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }"
            type="button"
            @click="filterTheme = theme"
          >
            {{ theme }}
          </button>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px">
          <div
            v-for="stage in stages.filter(item => item.goals.length > 0)"
            :key="stage.year"
          >
            <div
              style="font-size:11px;font-weight:700;color:#A8A29E;
                margin-bottom:6px;letter-spacing:.5px"
            >
              {{ stage.label }}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">
              <div
                v-for="goal in stage.goals"
                :key="goal.id"
                style="background:white;border-radius:12px;padding:12px 14px;
                  display:flex;align-items:center;gap:10px;
                  box-shadow:0 1px 4px rgba(0,0,0,.06);cursor:pointer"
                @click="openEditModal(goal)"
              >
                <span
                  :style="{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    background: themeColor(goal.theme) + '22',
                    color: themeColor(goal.theme),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontSize: '13px',
                  }"
                >
                  {{ themeIcon(goal.theme) }}
                </span>
                <span
                  :style="{
                    flex: 1,
                    fontSize: '13px',
                    color: goal.done ? '#A8A29E' : '#1C1917',
                    textDecoration: goal.done ? 'line-through' : 'none',
                  }"
                >
                  {{ goal.text }}
                </span>
                <span style="font-size:11px;color:#A8A29E">
                  {{ goal.targetYear }}年
                </span>
                <button
                  :style="{
                    background: goal.done ? '#DCFCE7' : '#F5F5F4',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '4px 8px',
                    fontSize: '11px',
                    color: goal.done ? '#16A34A' : '#A8A29E',
                    fontWeight: '600',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }"
                  type="button"
                  @click.stop="lifeplanStore.toggleDone(goal.id)"
                >
                  {{ goal.done ? '✓ 達成' : '未達成' }}
                </button>
              </div>
            </div>
          </div>

          <div
            v-if="filteredGoals.length === 0"
            style="text-align:center;padding:40px 0;color:#A8A29E;font-size:14px"
          >
            <div style="font-size:36px;margin-bottom:10px">
              🌟
            </div>
            <div>ライフゴールがまだありません</div>
          </div>
        </div>
      </div>

      <button
        style="width:100%;padding:14px 0;border-radius:14px;border:none;
          background:linear-gradient(135deg,#F97316,#EAB308);
          color:white;font-size:15px;font-weight:700;
          cursor:pointer;font-family:inherit"
        type="button"
        @click="openAddModal()"
      >
        ＋ ライフゴールを追加
      </button>
    </div>

    <div
      v-else-if="tab === 'simulator'"
      style="flex:1;overflow:hidden;display:flex;flex-direction:column"
    >
      <div
        style="display:flex;gap:8px;padding:10px 16px;overflow-x:auto;
          flex-shrink:0;background:white;border-bottom:1px solid #F5F5F4"
      >
        <div
          v-for="(color, theme) in THEME_COL"
          :key="theme"
          style="display:flex;align-items:center;gap:4px;flex-shrink:0"
        >
          <span
            :style="{
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              background: color + '22',
              color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
            }"
          >
            {{ themeIcon(String(theme)) }}
          </span>
          <span style="font-size:10px;color:#78716C">{{ theme }}</span>
        </div>
      </div>

      <div style="flex:1;overflow:hidden;display:flex">
        <div
          style="width:72px;flex-shrink:0;background:white;
            border-right:1px solid #F5F5F4"
        >
          <div
            style="height:32px;border-bottom:1px solid #F5F5F4;
              display:flex;align-items:center;padding:0 8px"
          >
            <span style="font-size:10px;color:#A8A29E">人物</span>
          </div>
          <div
            v-for="member in profileStore.members"
            :key="member.id"
            style="height:60px;display:flex;flex-direction:column;
              align-items:center;justify-content:center;
              border-bottom:1px solid #F5F5F4;padding:4px 6px"
          >
            <div style="font-size:11px;font-weight:600;color:#1C1917;text-align:center">
              {{ member.name }}
            </div>
            <div style="font-size:9px;color:#A8A29E">
              {{ REL_LABELS[member.rel] }}
            </div>
          </div>

          <div
            v-if="profileStore.members.length === 0"
            style="padding:16px 8px;font-size:11px;color:#A8A29E;text-align:center"
          >
            メンバーを追加してください
          </div>
        </div>

        <div
          ref="simScrollRef"
          style="flex:1;overflow-x:auto;overflow-y:hidden"
        >
          <div
            :style="{
              width: simYears.length * YEAR_W + 'px',
              position: 'relative',
            }"
          >
            <div
              style="height:32px;display:flex;position:sticky;
                top:0;background:white;border-bottom:1px solid #F5F5F4;z-index:10"
            >
              <div
                v-for="(year, i) in simYears"
                :key="year"
                :style="{
                  width: YEAR_W + 'px',
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRight: '1px solid #F5F5F4',
                  background: year === new Date().getFullYear()
                    ? '#FFF3E0' : 'transparent',
                }"
              >
                <span
                  v-if="i % 5 === 0"
                  :style="{
                    fontSize: '9px',
                    color: year === new Date().getFullYear()
                      ? '#EA580C' : '#A8A29E',
                    fontWeight: year === new Date().getFullYear() ? '700' : '400',
                  }"
                >
                  {{ year }}
                </span>
              </div>
            </div>

            <div
              :style="{
                position: 'absolute',
                top: '32px',
                left: todayX + YEAR_W / 2 + 'px',
                width: '2px',
                bottom: 0,
                background: 'rgba(234,88,12,.4)',
                pointerEvents: 'none',
                zIndex: 5,
              }"
            />

            <div
              v-for="member in profileStore.members"
              :key="member.id"
              style="position:relative;display:flex;height:60px;
                border-bottom:1px solid #F5F5F4"
            >
              <div
                v-for="(year, i) in simYears"
                :key="year"
                :style="{
                  position: 'absolute',
                  left: i * YEAR_W + 'px',
                  top: 0,
                  bottom: 0,
                  width: YEAR_W + 'px',
                  borderRight: '1px solid #F5F5F4',
                  background: year === new Date().getFullYear()
                    ? 'rgba(234,88,12,.04)' : 'transparent',
                  cursor: 'pointer',
                }"
                @click="openAddModal(member.id); goalForm.targetYear = year"
                @dragover.prevent
                @drop="onDrop(year, member.id)"
              />

              <div
                v-for="goal in memberGoals(member.id)"
                :key="goal.id"
                :style="{
                  position: 'absolute',
                  left: goalX(goal.targetYear) + YEAR_W / 2 - 14 + 'px',
                  top: '12px',
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: goal.done ? '#DCFCE7' : themeColor(goal.theme),
                  border: '2px solid white',
                  boxShadow: '0 2px 6px rgba(0,0,0,.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  cursor: 'grab',
                  zIndex: 4,
                  opacity: goal.done ? 0.6 : 1,
                }"
                draggable="true"
                :title="goal.text"
                @dragstart="onDragStart(goal.id)"
                @click.stop="openEditModal(goal)"
              >
                {{ goal.done ? '✓' : themeIcon(goal.theme) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="showModal"
        style="position:fixed;inset:0;background:rgba(0,0,0,.5);
          z-index:200;display:flex;align-items:flex-end;justify-content:center"
        @click.self="showModal = false"
      >
        <div
          style="width:100%;max-width:430px;background:white;
            border-radius:24px 24px 0 0;padding:24px 20px 40px;
            max-height:85svh;overflow-y:auto"
        >
          <div
            style="width:36px;height:4px;border-radius:2px;
              background:#E7E5E4;margin:0 auto 20px"
          />
          <div style="font-size:16px;font-weight:700;color:#1C1917;margin-bottom:20px">
            {{ editingGoal ? 'ライフゴールを編集' : 'ライフゴールを追加' }}
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              やりたいこと *
            </div>
            <input
              v-model="goalForm.text"
              placeholder="例: 世界一周旅行をする"
              :style="inputStyle"
            >
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:8px">
              テーマ
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button
                v-for="theme in THEMES.filter(item => item !== 'すべて')"
                :key="theme"
                :style="{
                  padding: '6px 12px',
                  borderRadius: '20px',
                  border: '1.5px solid',
                  borderColor: goalForm.theme === theme
                    ? themeColor(theme)
                    : 'rgba(0,0,0,.1)',
                  background: goalForm.theme === theme
                    ? themeColor(theme) + '22'
                    : 'white',
                  color: goalForm.theme === theme
                    ? themeColor(theme)
                    : '#78716C',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="goalForm.theme = theme"
              >
                {{ themeIcon(theme) }} {{ theme }}
              </button>
            </div>
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              目標年
            </div>
            <input
              v-model.number="goalForm.targetYear"
              type="number"
              :min="new Date().getFullYear()"
              :max="new Date().getFullYear() + 80"
              :style="inputStyle"
            >
          </div>

          <div style="margin-bottom:24px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:8px">
              対象メンバー
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button
                v-for="member in profileStore.members"
                :key="member.id"
                :style="{
                  padding: '7px 14px',
                  borderRadius: '20px',
                  border: '1.5px solid',
                  borderColor: goalForm.memberId === member.id
                    ? '#EA580C' : 'rgba(234,88,12,.2)',
                  background: goalForm.memberId === member.id
                    ? '#FFF3E0' : 'white',
                  color: goalForm.memberId === member.id
                    ? '#EA580C' : '#78716C',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="goalForm.memberId = member.id"
              >
                {{ member.name }}
              </button>
            </div>
            <div
              v-if="profileStore.members.length === 0"
              style="font-size:12px;color:#A8A29E"
            >
              先にアカウント画面でメンバーを設定してください
            </div>
          </div>

          <button
            :disabled="!goalForm.text.trim()"
            :style="{
              width: '100%',
              padding: '14px 0',
              borderRadius: '14px',
              border: 'none',
              background: goalForm.text.trim()
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : '#E7E5E4',
              color: goalForm.text.trim() ? 'white' : '#A8A29E',
              fontSize: '15px',
              fontWeight: '700',
              cursor: goalForm.text.trim() ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
              marginBottom: editingGoal ? '10px' : '0',
            }"
            type="button"
            @click="handleSaveGoal"
          >
            {{ editingGoal ? '更新する' : '追加する' }}
          </button>

          <button
            v-if="editingGoal"
            style="width:100%;padding:12px 0;border-radius:14px;
              border:1.5px solid #FCA5A5;background:white;color:#DC2626;
              font-size:14px;font-weight:600;cursor:pointer;font-family:inherit"
            type="button"
            @click="handleDeleteGoal"
          >
            削除する
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
