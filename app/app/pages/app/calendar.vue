<script setup lang="ts">
import DayTimeline from '~/components/calendar/DayTimeline.vue'
import WeekReviewCard from '~/components/calendar/WeekReviewCard.vue'
import AppPageHeader from '~/components/common/AppPageHeader.vue'
import { useGoalsStore } from '~/stores/goals'
import { useJournalStore } from '~/stores/journal'
import { useLifeplanStore } from '~/stores/lifeplan'
import { useSkillsStore } from '~/stores/skills'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import { fromDateStr, todayStr, toDateStr } from '~/utils/date'
import type { JournalEntry, LifeGoal, Task } from '~/types'

definePageMeta({ layout: 'app' })

type View = 'day' | 'month' | 'year'

interface CalendarDay {
  d: number
  dateStr: string
}

interface DayTimelineApi {
  openCreate: (hour?: number) => void
}

const journalStore = useJournalStore()
const tasksStore = useTasksStore()
const skillsStore = useSkillsStore()
const goalsStore = useGoalsStore()
const lifeplanStore = useLifeplanStore()
const ui = useUiStore()

const today = todayStr()
const view = ref<View>('day')
const selDate = ref(today)
const calYear = ref(new Date().getFullYear())
const calMonth = ref(new Date().getMonth())
const yearView = ref(new Date().getFullYear())

const draft = reactive<Omit<JournalEntry, 'date' | 'saved'>>({
  mood: '',
  condition: '',
  sleep: 7,
  routines: {},
  goodThing: '',
  badThing: '',
  tomorrow: '',
})

const entry = ref<JournalEntry | null>(null)
const isSavingJournal = ref(false)

const MOODS = ['😄', '😊', '😐', '😔', '😣'] as const
const CONDITIONS = ['絶好調', '良い', '普通', '疲れ気味', 'しんどい'] as const
const STATIC_SCHEDULE = [
  { id: 'meeting', time: '09:00', title: 'チームミーティング', color: '#EA580C' },
  { id: 'lunch', time: '12:00', title: 'ランチ', color: '#15803D' },
  { id: 'review', time: '15:00', title: '資料レビュー', color: '#B45309' },
] as const
const timelineRef = ref<DayTimelineApi | null>(null)

const THEME_ICON: Record<LifeGoal['theme'], string> = {
  キャリア: '💼',
  家族: '👨‍👩‍👧',
  旅行: '✈️',
  資産: '💰',
  健康: '💪',
  学習: '📚',
  趣味: '🎨',
  その他: '⭐',
}

const navBtnStyle = {
  background: '#FFE4C4',
  border: 'none',
  padding: '5px 12px',
  borderRadius: '10px',
  cursor: 'pointer',
  fontSize: '12px',
  fontFamily: 'inherit',
  color: '#EA580C',
  fontWeight: '700',
}

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: '12px',
  border: '1.5px solid rgba(234,88,12,.2)',
  fontSize: '13px',
  fontFamily: 'inherit',
  outline: 'none',
  color: '#1C1917',
  background: 'white',
  boxSizing: 'border-box' as const,
}

async function loadVisibleMonth() {
  const y = calYear.value
  const m = String(calMonth.value + 1).padStart(2, '0')
  const last = new Date(y, calMonth.value + 1, 0).getDate()
  await journalStore.loadRange(`${y}-${m}-01`, `${y}-${m}-${String(last).padStart(2, '0')}`)
}

onMounted(async () => {
  await Promise.all([
    tasksStore.load(),
    skillsStore.load(),
    goalsStore.load(),
    lifeplanStore.load(),
  ])
  await loadVisibleMonth()
})

function setSelectedDate(dateStr: string) {
  selDate.value = dateStr
  const d = fromDateStr(dateStr)
  calYear.value = d.getFullYear()
  calMonth.value = d.getMonth()
}

const calDays = computed<Array<CalendarDay | null>>(() => {
  const firstDay = new Date(calYear.value, calMonth.value, 1).getDay()
  const daysInMonth = new Date(calYear.value, calMonth.value + 1, 0).getDate()
  const blanks: Array<CalendarDay | null> = Array.from({ length: firstDay }, () => null)
  const days: CalendarDay[] = Array.from({ length: daysInMonth }, (_, i) => {
    const d = i + 1
    return {
      d,
      dateStr: `${calYear.value}-${String(calMonth.value + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    }
  })
  return [...blanks, ...days]
})

const isPast = computed(() => selDate.value < today)
const isToday = computed(() => selDate.value === today)
const selectedJournal = computed(() => journalStore.journalMap[selDate.value])
const selectedFutureTasks = computed(() =>
  tasksStore.tasks.filter(task => !task.done && task.date === selDate.value),
)
const selectedCompletedTasks = computed(() =>
  tasksStore.tasks.filter(task => task.done && task.completedDate === selDate.value),
)

const selectedDateObj = computed(() => fromDateStr(selDate.value))
const isSunday = computed(() => selectedDateObj.value.getDay() === 0)
const weekStart = computed(() => {
  const d = fromDateStr(selDate.value)
  d.setDate(d.getDate() - 6)
  return toDateStr(d)
})

const routineLabels = computed(() => {
  const routineTasks = tasksStore.tasks
    .filter(task => task.routine)
    .slice(0, 3)
    .map(task => task.text)
  const fallback = ['朝のルーティン', '昼のルーティン', '夜のルーティン']
  return [0, 1, 2].map(i => routineTasks[i] ?? fallback[i] ?? '')
})

function applyEntryToDraft(source: JournalEntry | null) {
  draft.mood = source?.mood ?? ''
  draft.condition = source?.condition ?? ''
  draft.sleep = source?.sleep ?? 7
  draft.routines = { ...(source?.routines ?? {}) }
  draft.goodThing = source?.goodThing ?? ''
  draft.badThing = source?.badThing ?? ''
  draft.tomorrow = source?.tomorrow ?? ''
}

watch(
  selDate,
  async (date) => {
    entry.value = await journalStore.getEntry(date)
    applyEntryToDraft(entry.value)
  },
  { immediate: true },
)

async function saveJournal() {
  isSavingJournal.value = true
  try {
    const saved = await journalStore.upsertEntry({
      ...draft,
      date: selDate.value,
      saved: true,
    })
    entry.value = saved
    ui.showToast('📔 振り返りを保存しました')
  } finally {
    isSavingJournal.value = false
  }
}

function prevDay() {
  const d = fromDateStr(selDate.value)
  d.setDate(d.getDate() - 1)
  setSelectedDate(toDateStr(d))
}

function nextDay() {
  const d = fromDateStr(selDate.value)
  d.setDate(d.getDate() + 1)
  setSelectedDate(toDateStr(d))
}

async function prevMonth() {
  if (calMonth.value === 0) {
    calMonth.value = 11
    calYear.value--
  } else {
    calMonth.value--
  }
  await loadVisibleMonth()
}

async function nextMonth() {
  if (calMonth.value === 11) {
    calMonth.value = 0
    calYear.value++
  } else {
    calMonth.value++
  }
  await loadVisibleMonth()
}

function selectDay(dateStr: string) {
  setSelectedDate(dateStr)
  view.value = 'day'
}

function dotColor(dateStr: string): string | null {
  if (dateStr < today) {
    return journalStore.journalMap[dateStr]?.saved ? '#8B5CF6' : null
  }
  const count = tasksStore.tasks.filter(
    task => task.date === dateStr && !task.done,
  ).length
  if (count === 0) return null
  if (count === 1) return '#16A34A'
  if (count <= 3) return '#CA8A04'
  return '#DC2626'
}

const skillMinsThisMonth = computed(() => {
  const prefix = `${calYear.value}-${String(calMonth.value + 1).padStart(2, '0')}`
  return skillsStore.skills
    .map(skill => ({
      id: skill.id,
      label: skill.label,
      mins: skill.log
        .filter(log => log.date.startsWith(prefix))
        .reduce((sum, log) => sum + log.minutes, 0),
    }))
    .filter(skill => skill.mins > 0)
})

const monthsGrid = computed(() =>
  Array.from({ length: 12 }, (_, i) => {
    const m = String(i + 1).padStart(2, '0')
    const prefix = `${yearView.value}-${m}`
    const minutes = skillsStore.skills.reduce(
      (sum, skill) =>
        sum + skill.log
          .filter(log => log.date.startsWith(prefix))
          .reduce((s2, log) => s2 + log.minutes, 0),
      0,
    )
    return {
      month: i + 1,
      label: `${i + 1}月`,
      minutes,
      isCurrentMonth:
        i === new Date().getMonth() &&
        yearView.value === new Date().getFullYear(),
    }
  }),
)

const yearLifeGoals = computed(() =>
  lifeplanStore.lifeGoals.filter(goal => goal.targetYear === yearView.value),
)

const averageGoalProgress = computed(() =>
  goalsStore.goalsWithProg.length > 0
    ? Math.round(
        goalsStore.goalsWithProg.reduce(
          (sum, goal) => sum + goal.calcedProg,
          0,
        ) / goalsStore.goalsWithProg.length,
      )
    : 0,
)

function fmtMin(min: number): string {
  if (min === 0) return '-'
  if (min < 60) return `${min}分`
  return `${(min / 60).toFixed(1)}h`
}

function goMonthFromYear(month: number) {
  calYear.value = yearView.value
  calMonth.value = month - 1
  view.value = 'month'
  loadVisibleMonth()
}

function openTaskCreator() {
  timelineRef.value?.openCreate()
}
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%;background:#FFF8F0">
    <AppPageHeader title="カレンダー" />
    <div style="padding:12px 14px 0;background:white;flex-shrink:0">
      <div
        style="display:flex;background:#FFE4C4;border-radius:12px;
          padding:3px;margin-bottom:12px;gap:2px;flex-shrink:0"
      >
        <button
          v-for="[v, label] in [['day','日'],['month','月'],['year','年']]"
          :key="v"
          :style="{
            flex: 1,
            padding: '7px 0',
            fontSize: '12px',
            border: 'none',
            borderRadius: '9px',
            background: view === v ? 'white' : 'transparent',
            color: view === v ? '#EA580C' : '#A8A29E',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: view === v ? '700' : '400',
            boxShadow: view === v ? '0 2px 6px rgba(91,95,239,.15)' : 'none',
          }"
          type="button"
          @click="view = v as View"
        >
          {{ label }}
        </button>
      </div>
    </div>

    <div v-if="view === 'day'" style="flex:1;overflow-y:auto;padding:12px 14px 30px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <button :style="navBtnStyle" type="button" @click="prevDay">◀</button>
        <span style="font-size:14px;font-weight:700;color:#1C1917">
          {{ selectedDateObj.getFullYear() }}年{{ selectedDateObj.getMonth() + 1 }}月{{ selectedDateObj.getDate() }}日（{{ ['日','月','火','水','木','金','土'][selectedDateObj.getDay()] }}）
        </span>
        <button :style="navBtnStyle" type="button" @click="nextDay">▶</button>
      </div>

      <WeekReviewCard
        v-if="isSunday"
        :sel-date="selDate"
        :week-start="weekStart"
      />

      <div
        v-if="isPast"
        style="border-radius:18px;background:rgba(2,132,199,.06);padding:15px"
      >
        <div style="font-size:12px;font-weight:700;color:#0284C7;margin-bottom:12px">
          📔 {{ selectedDateObj.getMonth() + 1 }}/{{ selectedDateObj.getDate() }}の振り返り
        </div>

        <template v-if="entry?.saved">
          <div
            style="display:flex;align-items:center;gap:10px;margin-bottom:9px;
              padding:9px 11px;background:white;border-radius:12px"
          >
            <span style="font-size:24px">{{ entry.mood }}</span>
            <div>
              <div style="font-size:10px;color:#A8A29E">気分</div>
              <div style="font-size:12px;color:#1C1917;font-weight:600">
                {{ entry.condition }}
              </div>
            </div>
            <div style="margin-left:auto;text-align:right">
              <div style="font-size:10px;color:#A8A29E">睡眠</div>
              <div style="font-size:14px;font-weight:700;color:#EA580C">
                {{ entry.sleep }}h
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:9px">
            <div
              v-for="(label, i) in routineLabels"
              :key="i"
              :style="{
                padding: '7px',
                background: entry.routines[`r${i}`] ? '#DCFCE7' : '#FEE2E2',
                borderRadius: '10px',
                textAlign: 'center',
              }"
            >
              <div style="font-size:10px;color:#78716C;margin-bottom:1px">
                {{ label }}
              </div>
              <div
                :style="{
                  fontSize: '11px',
                  fontWeight: '700',
                  color: entry.routines[`r${i}`] ? '#16A34A' : '#DC2626',
                }"
              >
                {{ entry.routines[`r${i}`] ? '✓' : '×' }}
              </div>
            </div>
          </div>

          <div
            v-for="[label, value] in [
              ['🌟 良かったこと', entry.goodThing],
              ['⚠️ 悪かったこと', entry.badThing],
              ['📌 明日頑張ること', entry.tomorrow],
            ]"
            v-show="value"
            :key="label"
            style="margin-bottom:7px;padding:8px 11px;background:white;border-radius:10px"
          >
            <div style="font-size:9px;font-weight:700;color:#A8A29E;margin-bottom:2px">
              {{ label }}
            </div>
            <div style="font-size:12px;color:#44403C;line-height:1.5">
              {{ value }}
            </div>
          </div>
        </template>

        <template v-else>
          <div style="margin-bottom:11px">
            <div style="font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:6px">
              気分
            </div>
            <div style="display:flex;gap:6px">
              <button
                v-for="(emoji, i) in MOODS"
                :key="emoji"
                :style="{
                  fontSize: '20px',
                  background: draft.mood === emoji ? 'white' : 'rgba(255,255,255,.5)',
                  border: `1.5px solid ${draft.mood === emoji ? '#EA580C' : 'transparent'}`,
                  borderRadius: '10px',
                  padding: '5px 7px',
                  cursor: 'pointer',
                }"
                type="button"
                @click="draft.mood = emoji"
              >
                {{ emoji }}
              </button>
            </div>
          </div>

          <div style="margin-bottom:11px">
            <div style="font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:6px">
              体調
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap">
              <button
                v-for="condition in CONDITIONS"
                :key="condition"
                :style="{
                  padding: '5px 12px',
                  fontSize: '11px',
                  background: draft.condition === condition
                    ? 'linear-gradient(135deg,#F97316,#EAB308)' : 'white',
                  color: draft.condition === condition ? 'white' : '#78716C',
                  border: 'none',
                  borderRadius: '20px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="draft.condition = condition"
              >
                {{ condition }}
              </button>
            </div>
          </div>

          <div style="margin-bottom:11px">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px">
              <div style="font-size:11px;font-weight:700;color:#A8A29E">
                睡眠時間
              </div>
              <div style="font-size:14px;font-weight:700;color:#EA580C">
                {{ draft.sleep }}時間
              </div>
            </div>
            <input
              v-model.number="draft.sleep"
              type="range"
              min="3"
              max="12"
              step="0.5"
              style="width:100%;accent-color:#EA580C"
            >
          </div>

          <div style="margin-bottom:11px">
            <div style="font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:6px">
              ルーティン達成
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:5px">
              <button
                v-for="(label, i) in routineLabels"
                :key="i"
                :style="{
                  padding: '7px 4px',
                  background: draft.routines[`r${i}`] ? '#DCFCE7' : 'white',
                  border: 'none',
                  borderRadius: '10px',
                  fontSize: '10px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  color: draft.routines[`r${i}`] ? '#16A34A' : '#78716C',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="draft.routines[`r${i}`] = !draft.routines[`r${i}`]"
              >
                {{ label }}<br>{{ draft.routines[`r${i}`] ? '✓' : '—' }}
              </button>
            </div>
          </div>

          <div style="margin-bottom:9px">
            <div style="font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:4px">
              良かったこと
            </div>
            <textarea
              v-model="draft.goodThing"
              rows="2"
              placeholder="今日うまくいったこと…"
              :style="{ ...inputStyle, border: 'none', resize: 'none' }"
            />
          </div>

          <div style="margin-bottom:9px">
            <div style="font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:4px">
              悪かったこと・改善点
            </div>
            <textarea
              v-model="draft.badThing"
              rows="2"
              placeholder="うまくいかなかったこと…"
              :style="{ ...inputStyle, border: 'none', resize: 'none' }"
            />
          </div>

          <div style="margin-bottom:13px">
            <div style="font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:4px">
              明日頑張ること
            </div>
            <textarea
              v-model="draft.tomorrow"
              rows="2"
              placeholder="明日取り組むこと…"
              :style="{ ...inputStyle, border: 'none', resize: 'none' }"
            />
          </div>

          <button
            :disabled="!draft.mood || isSavingJournal"
            style="width:100%;padding:13px 0;border-radius:14px;border:none;
              background:#0284C7;color:white;font-size:14px;font-weight:700;
              cursor:pointer;font-family:inherit"
            type="button"
            @click="saveJournal"
          >
            📔 振り返りを保存
          </button>
        </template>
      </div>

      <div
        v-else
        style="border-radius:18px;background:white;
          box-shadow:0 2px 14px rgba(28,25,23,.07);padding:14px"
      >
        <div
          v-if="!isToday"
          style="display:flex;align-items:center;justify-content:space-between;margin-bottom:11px"
        >
          <span style="font-size:12px;font-weight:700;color:#EA580C">
            {{ selectedDateObj.getMonth() + 1 }}/{{ selectedDateObj.getDate() }}の予定
          </span>
          <button
            style="font-size:11px;color:#EA580C;background:none;border:none;
              cursor:pointer;font-family:inherit;font-weight:700"
            type="button"
            @click="openTaskCreator"
          >
            + タスク追加
          </button>
        </div>
        <DayTimeline ref="timelineRef" :date-key="selDate" :is-today="isToday" />
      </div>
    </div>

    <div v-else-if="view === 'month'" style="flex:1;overflow-y:auto;padding:12px 14px 30px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <button :style="navBtnStyle" type="button" @click="prevMonth">◀</button>
        <span style="font-size:14px;font-weight:700;color:#1C1917">
          {{ calYear }}年{{ calMonth + 1 }}月
        </span>
        <button :style="navBtnStyle" type="button" @click="nextMonth">▶</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-bottom:10px">
        <template
          v-for="(day, i) in ['日','月','火','水','木','金','土']"
          :key="day"
        >
          <div
            :style="{
              textAlign: 'center',
              fontSize: '10px',
              color: i === 0 ? '#DC2626' : i === 6 ? '#EA580C' : '#A8A29E',
              paddingBottom: '4px',
              fontWeight: '600',
            }"
          >
            {{ day }}
          </div>
        </template>

        <div v-for="(day, i) in calDays" :key="i">
          <div
            v-if="day"
            :style="{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '5px 1px',
              borderRadius: '11px',
              cursor: 'pointer',
              background: day.dateStr === selDate
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : day.dateStr === today ? '#FFE4C4' : 'transparent',
            }"
            @click="setSelectedDate(day.dateStr)"
          >
            <span
              :style="{
                fontSize: '12px',
                color: day.dateStr === selDate ? 'white'
                  : day.dateStr === today ? '#EA580C'
                  : i % 7 === 0 ? '#DC2626'
                  : i % 7 === 6 ? '#EA580C'
                  : '#1C1917',
                fontWeight: day.dateStr === today || day.dateStr === selDate ? '700' : '400',
              }"
            >
              {{ day.d }}
            </span>
            <div
              :style="{
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                marginTop: '3px',
                background: day.dateStr === selDate
                  ? 'rgba(255,255,255,.7)'
                  : dotColor(day.dateStr) ?? 'transparent',
              }"
            />
          </div>
          <div v-else />
        </div>
      </div>

      <div style="display:flex;gap:9px;font-size:10px;color:#A8A29E;margin-bottom:12px;flex-wrap:wrap">
        <span>🟢余裕</span>
        <span>🟡やや多め</span>
        <span>🔴詰まってる</span>
        <span>🟣日記あり</span>
      </div>

      <div
        style="padding:14px;border-radius:16px;background:white;
          box-shadow:0 2px 14px rgba(28,25,23,.07);margin-bottom:12px"
      >
        <div style="font-size:12px;font-weight:700;color:#1C1917;margin-bottom:10px">
          📆 {{ calMonth + 1 }}月の目標・スキル進捗
        </div>
        <div
          v-if="goalsStore.goalsWithProg.length === 0 && skillMinsThisMonth.length === 0"
          style="font-size:12px;color:#A8A29E;text-align:center;padding:6px 0"
        >
          データがありません
        </div>
        <div
          v-for="goal in goalsStore.goalsWithProg"
          :key="goal.id"
          style="margin-bottom:8px"
        >
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px">
            <span
              :style="{
                color: goal.calcedProg >= 100 ? '#A8A29E' : '#1C1917',
                fontWeight: '600',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '70%',
                textDecoration: goal.calcedProg >= 100 ? 'line-through' : 'none',
              }"
            >
              {{ goal.title }}
            </span>
            <span
              :style="{
                color: goal.calcedProg >= 100 ? '#15803D' : '#EA580C',
                fontWeight: '700',
              }"
            >
              {{ goal.calcedProg }}%
            </span>
          </div>
          <div style="height:5px;background:rgba(234,88,12,.08);border-radius:99px;overflow:hidden">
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
        </div>
        <div
          v-if="skillMinsThisMonth.length > 0"
          style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"
        >
          <span
            v-for="skill in skillMinsThisMonth"
            :key="skill.id"
            style="font-size:10px;padding:4px 10px;background:#FFE4C4;
              color:#7C2D12;border-radius:9px;font-weight:600"
          >
            {{ skill.label }} {{ fmtMin(skill.mins) }}
          </span>
        </div>
      </div>

      <div
        v-if="selDate < today"
        style="padding:14px;border-radius:16px;background:rgba(2,132,199,.05)"
      >
        <div style="font-size:12px;font-weight:700;color:#0284C7;margin-bottom:9px">
          {{ selDate }}の記録
        </div>
        <div v-if="selectedJournal?.saved">
          <div
            style="padding:9px 11px;background:white;border-radius:10px;
              font-size:12px;color:#44403C;line-height:1.6;margin-top:7px"
          >
            <span style="font-size:10px;font-weight:700;color:#0284C7">📔 振り返り　</span>
            気分{{ selectedJournal.mood }}
            体調「{{ selectedJournal.condition }}」
            睡眠{{ selectedJournal.sleep }}h
            <div v-if="selectedJournal.goodThing" style="margin-top:4px">
              🌟 {{ selectedJournal.goodThing }}
            </div>
          </div>
        </div>
        <div
          v-for="item in STATIC_SCHEDULE"
          :key="item.id"
          style="display:flex;align-items:center;gap:7px;font-size:12px;
            color:#1C1917;margin-bottom:4px;padding:5px 8px;background:white;border-radius:9px"
        >
          <span :style="{ width: '3px', height: '14px', borderRadius: '2px', background: item.color }" />
          {{ item.time }} {{ item.title }}
        </div>
        <div
          v-for="task in selectedCompletedTasks"
          :key="task.id"
          style="font-size:12px;color:#44403C;padding:3px 0;display:flex;gap:6px"
        >
          <span style="color:#15803D">✓</span>{{ task.text }}
        </div>
        <button
          v-if="!selectedJournal?.saved"
          style="width:100%;margin-top:9px;padding:9px 0;background:#FFE4C4;
            color:#EA580C;border:none;border-radius:11px;cursor:pointer;
            font-size:12px;font-weight:700;font-family:inherit"
          type="button"
          @click="selectDay(selDate)"
        >
          📔 この日を振り返る →
        </button>
      </div>

      <div
        v-else-if="!isToday"
        style="padding:14px;border-radius:16px;background:rgba(234,88,12,.05)"
      >
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:9px">
          <span style="font-size:12px;font-weight:700;color:#EA580C">
            {{ selDate }}{{ selDate === today ? '（今日）' : '' }}の予定
          </span>
        </div>
        <div
          v-for="task in selectedFutureTasks"
          :key="task.id"
          style="display:flex;align-items:center;gap:7px;font-size:12px;
            color:#1C1917;margin-bottom:5px;padding:6px 8px;
            background:white;border-radius:9px"
        >
          <div
            :style="{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: ['#DC2626','#B45309','#EA580C','#15803D','#A8A29E'][task.pri - 1],
            }"
          />
          {{ task.text }}
        </div>
        <div
          v-if="selectedFutureTasks.length === 0"
          style="font-size:12px;color:#A8A29E;text-align:center"
        >
          予定なし
        </div>
      </div>
    </div>

    <div v-else-if="view === 'year'" style="flex:1;overflow-y:auto;padding:12px 14px 30px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <button :style="navBtnStyle" type="button" @click="yearView--">◀</button>
        <span style="font-size:14px;font-weight:700;color:#1C1917">
          {{ yearView }}年
        </span>
        <button :style="navBtnStyle" type="button" @click="yearView++">▶</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin-bottom:14px">
        <button
          v-for="month in monthsGrid"
          :key="month.month"
          :style="{
            padding: '9px',
            border: 'none',
            borderRadius: '13px',
            cursor: 'pointer',
            background: month.isCurrentMonth
              ? 'linear-gradient(135deg,#F97316,#EAB308)'
              : '#FFE4C4',
            textAlign: 'center',
            fontFamily: 'inherit',
          }"
          type="button"
          @click="goMonthFromYear(month.month)"
        >
          <div
            :style="{
              fontSize: '11px',
              fontWeight: '700',
              color: month.isCurrentMonth ? 'white' : '#78716C',
              marginBottom: '4px',
            }"
          >
            {{ month.label }}
          </div>
          <div
            :style="{
              fontSize: '13px',
              fontWeight: '700',
              color: month.isCurrentMonth ? 'white' : '#15803D',
            }"
          >
            {{ month.minutes > 0 ? fmtMin(month.minutes) : '—' }}
          </div>
          <div
            :style="{
              fontSize: '9px',
              color: month.isCurrentMonth ? 'rgba(255,255,255,.8)' : '#A8A29E',
            }"
          >
            スキル時間
          </div>
        </button>
      </div>

      <div
        style="padding:14px;border:none;box-shadow:0 2px 14px rgba(28,25,23,.07);
          border-radius:16px;background:white;margin-bottom:12px"
      >
        <div style="font-size:12px;font-weight:700;color:#1C1917;margin-bottom:10px">
          🏆 年間目標
        </div>
        <div
          v-if="goalsStore.goalsWithProg.length === 0"
          style="font-size:12px;color:#A8A29E;text-align:center;padding:10px 0"
        >
          目標がありません
        </div>
        <div
          v-for="goal in goalsStore.goalsWithProg"
          :key="goal.id"
          style="padding:8px 0;margin-bottom:2px"
        >
          <div style="display:flex;align-items:center;gap:10px">
            <div
              :style="{
                width: '18px',
                height: '18px',
                borderRadius: '5px',
                border: `2px solid ${goal.calcedProg >= 100 ? '#15803D' : 'rgba(234,88,12,.28)'}`,
                background: goal.calcedProg >= 100 ? '#15803D' : 'white',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: '10px',
              }"
            >
              {{ goal.calcedProg >= 100 ? '✓' : '' }}
            </div>
            <div
              :style="{
                flex: 1,
                fontSize: '12px',
                fontWeight: '600',
                color: goal.calcedProg >= 100 ? '#A8A29E' : '#1C1917',
                textDecoration: goal.calcedProg >= 100 ? 'line-through' : 'none',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }"
            >
              {{ goal.title }}
              <span v-if="goal.type === 'long'" style="font-size:9px;color:#A8A29E;font-weight:400">
                ・長期目標
              </span>
            </div>
            <span
              :style="{
                fontSize: '11px',
                fontWeight: '700',
                color: goal.calcedProg >= 100 ? '#15803D' : '#EA580C',
              }"
            >
              {{ goal.calcedProg }}%
            </span>
          </div>
          <div style="margin-left:28px;margin-top:4px">
            <div style="height:4px;background:rgba(234,88,12,.08);border-radius:99px;overflow:hidden">
              <div
                :style="{
                  height: '100%',
                  width: Math.min(goal.calcedProg, 100) + '%',
                  background: goal.calcedProg >= 100 ? '#15803D' : '#EA580C',
                  borderRadius: '99px',
                }"
              />
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="yearLifeGoals.length > 0"
        style="background:white;border-radius:16px;padding:14px;
          box-shadow:0 2px 14px rgba(28,25,23,.07);margin-bottom:12px"
      >
        <div style="font-size:12px;font-weight:700;color:#1C1917;margin-bottom:10px">
          🌿 ライフプランの{{ yearView }}年目標
        </div>
        <div
          v-for="goal in yearLifeGoals"
          :key="goal.id"
          style="display:flex;align-items:center;gap:10px;padding:7px 0;cursor:pointer"
          @click="lifeplanStore.toggleDone(goal.id)"
        >
          <span style="font-size:14px">
            {{ THEME_ICON[goal.theme] ?? '⭐' }}
          </span>
          <div
            :style="{
              flex: 1,
              fontSize: '12px',
              fontWeight: '600',
              color: goal.done ? '#A8A29E' : '#1C1917',
              textDecoration: goal.done ? 'line-through' : 'none',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }"
          >
            {{ goal.text }}
          </div>
          <span v-if="goal.done" style="font-size:10px;color:#15803D;font-weight:700">
            ✓達成
          </span>
        </div>
      </div>

      <div style="padding:14px;background:linear-gradient(135deg,#F97316,#EAB308);border-radius:16px;color:white">
        <div style="font-size:12px;font-weight:700;margin-bottom:9px;opacity:.9">
          📊 {{ yearView }}年のまとめ
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div>
            <div style="font-size:24px;font-weight:800">
              {{ averageGoalProgress }}%
            </div>
            <div style="font-size:10px;opacity:.85">
              目標の平均進捗
            </div>
          </div>
          <div>
            <div style="font-size:24px;font-weight:800">
              {{ goalsStore.goalsWithProg.filter(goal => goal.calcedProg >= 100).length }}
            </div>
            <div style="font-size:10px;opacity:.85">
              達成した目標
            </div>
          </div>
        </div>
        <div
          style="margin-top:10px;padding-top:10px;
            border-top:1px solid rgba(255,255,255,.25);
            display:flex;justify-content:space-between;align-items:center"
        >
          <span style="font-size:11px;opacity:.9">🌱 スキルにかけた時間</span>
          <span style="font-size:15px;font-weight:800">
            {{ fmtMin(monthsGrid.reduce((sum, month) => sum + month.minutes, 0)) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
