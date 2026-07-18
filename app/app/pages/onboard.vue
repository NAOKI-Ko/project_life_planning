<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { todayStr, daysAgoStr } from '~/utils/date'
import type { JournalEntry, Task } from '~/types'

const auth = useAuthStore()
const { $repo } = useNuxtApp()

const cardIndex = ref(0)
const touchStartX = ref(0)

const yesterdayDate = daysAgoStr(1)
const todayDate = todayStr()

const journal = ref<JournalEntry | null>(null)
const journalDraft = reactive<Omit<JournalEntry, 'date' | 'saved'>>({
  mood: '',
  condition: '',
  sleep: 7,
  routines: {},
  goodThing: '',
  badThing: '',
  tomorrow: '',
})
const journalSaving = ref(false)

const todayTasks = ref<Task[]>([])

const MOODS = ['😊', '😄', '😁', '😔', '😩'] as const
const MOOD_LABELS = ['普通', '良い', '最高', '悪い', '最悪'] as const
const CONDITIONS = ['絶好調', '良い', '普通', '疲れ気味', '不調'] as const

type JournalTextField = 'goodThing' | 'badThing' | 'tomorrow'

const JOURNAL_TEXT_FIELDS: Array<{ field: JournalTextField, label: string }> = [
  { field: 'goodThing', label: '良かったこと' },
  { field: 'badThing', label: '改善したいこと' },
  { field: 'tomorrow', label: '翌日やること' },
]

const PRI_COLORS: Record<Task['pri'], string> = {
  1: '#DC2626',
  2: '#EA580C',
  3: '#CA8A04',
  4: '#16A34A',
  5: '#78716C',
}

const PRI_LABELS: Record<Task['pri'], string> = {
  1: '最高',
  2: '高',
  3: '中',
  4: '低',
  5: 'その他',
}

onMounted(async () => {
  journal.value = await $repo.journal.get(yesterdayDate)
  const allTasks = await $repo.tasks.list()
  todayTasks.value = allTasks
    .filter(task => task.date === todayDate && !task.done)
    .slice(0, 5)
})

async function saveJournal() {
  journalSaving.value = true
  try {
    const entry: JournalEntry = {
      ...journalDraft,
      date: yesterdayDate,
      saved: true,
    }
    journal.value = await $repo.journal.upsert(entry)
  } finally {
    journalSaving.value = false
  }
}

function onTouchStart(e: TouchEvent) {
  const firstTouch = e.touches[0]
  if (!firstTouch) return
  touchStartX.value = firstTouch.clientX
}

function onTouchEnd(e: TouchEvent) {
  const firstTouch = e.changedTouches[0]
  if (!firstTouch) return

  const dx = firstTouch.clientX - touchStartX.value
  if (Math.abs(dx) < 40) return
  if (dx < 0 && cardIndex.value < 1) cardIndex.value++
  if (dx > 0 && cardIndex.value > 0) cardIndex.value--
}

async function goToApp() {
  auth.goToApp()
  await navigateTo('/app/memo')
}

async function handleNext() {
  if (cardIndex.value < 1) {
    cardIndex.value++
  } else {
    await goToApp()
  }
}
</script>

<template>
  <div
    :style="{
      width: '100%',
      maxWidth: '430px',
      height: '100svh',
      margin: '0 auto',
      background: 'linear-gradient(135deg, #F97316 0%, #EAB308 100%)',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: '\'Hiragino Sans\', \'Helvetica Neue\', sans-serif',
      overflow: 'hidden',
      position: 'relative',
    }"
    @touchstart="onTouchStart"
    @touchend="onTouchEnd"
  >
    <button
      style="position:absolute;top:52px;right:20px;background:none;border:none;
        color:rgba(255,255,255,.85);font-size:13px;cursor:pointer;
        font-family:inherit;z-index:10"
      type="button"
      @click="goToApp"
    >
      スキップ
    </button>

    <div style="padding:52px 24px 16px;flex-shrink:0">
      <div style="font-size:20px;font-weight:800;color:white;letter-spacing:0">
        {{ cardIndex === 0 ? '昨日の振り返り' : '今日のタスク' }}
      </div>
      <div style="font-size:12px;color:rgba(255,255,255,.75);margin-top:4px">
        {{ cardIndex === 0 ? yesterdayDate : todayDate }}
      </div>
    </div>

    <div style="flex:1;overflow-y:auto;padding:0 20px">
      <div v-if="cardIndex === 0">
        <div
          v-if="journal?.saved"
          style="background:rgba(255,255,255,.95);border-radius:18px;padding:20px"
        >
          <div style="font-size:13px;color:#78716C;margin-bottom:12px">
            保存済みの振り返り
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:14px;color:#1C1917">
            <div>気分: {{ journal.mood }}</div>
            <div>体調: {{ journal.condition }}</div>
            <div>睡眠: {{ journal.sleep }}時間</div>
            <div v-if="journal.goodThing">良かったこと: {{ journal.goodThing }}</div>
            <div v-if="journal.badThing">改善点: {{ journal.badThing }}</div>
            <div v-if="journal.tomorrow">翌日やること: {{ journal.tomorrow }}</div>
          </div>
        </div>

        <div
          v-else
          style="background:rgba(255,255,255,.95);border-radius:18px;padding:20px;
            display:flex;flex-direction:column;gap:16px"
        >
          <div>
            <div style="font-size:12px;color:#78716C;margin-bottom:8px;font-weight:600">
              気分
            </div>
            <div style="display:flex;gap:8px">
              <button
                v-for="(emoji, i) in MOODS"
                :key="emoji"
                :style="{
                  flex: 1,
                  padding: '8px 0',
                  borderRadius: '10px',
                  border: '1.5px solid',
                  borderColor: journalDraft.mood === MOOD_LABELS[i]
                    ? '#EA580C' : 'rgba(234,88,12,.2)',
                  background: journalDraft.mood === MOOD_LABELS[i]
                    ? '#FFF3E0' : 'white',
                  cursor: 'pointer',
                  fontSize: '18px',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="journalDraft.mood = MOOD_LABELS[i] ?? ''"
              >
                {{ emoji }}
              </button>
            </div>
          </div>

          <div>
            <div style="font-size:12px;color:#78716C;margin-bottom:8px;font-weight:600">
              体調
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button
                v-for="condition in CONDITIONS"
                :key="condition"
                :style="{
                  padding: '7px 12px',
                  borderRadius: '20px',
                  border: '1.5px solid',
                  borderColor: journalDraft.condition === condition
                    ? '#EA580C' : 'rgba(234,88,12,.2)',
                  background: journalDraft.condition === condition ? '#FFF3E0' : 'white',
                  color: journalDraft.condition === condition ? '#EA580C' : '#78716C',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="journalDraft.condition = condition"
              >
                {{ condition }}
              </button>
            </div>
          </div>

          <div>
            <div style="font-size:12px;color:#78716C;margin-bottom:8px;font-weight:600">
              睡眠時間: {{ journalDraft.sleep }}時間
            </div>
            <input
              v-model.number="journalDraft.sleep"
              type="range"
              min="0"
              max="12"
              step="0.5"
              style="width:100%;accent-color:#EA580C"
            >
          </div>

          <div
            v-for="item in JOURNAL_TEXT_FIELDS"
            :key="item.field"
          >
            <div style="font-size:12px;color:#78716C;margin-bottom:6px;font-weight:600">
              {{ item.label }}
            </div>
            <textarea
              v-model="journalDraft[item.field]"
              :placeholder="`${item.label}を入力...`"
              rows="2"
              :style="{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1.5px solid rgba(234,88,12,.2)',
                fontSize: '13px',
                fontFamily: 'inherit',
                resize: 'none',
                outline: 'none',
                boxSizing: 'border-box',
                color: '#1C1917',
              }"
            />
          </div>

          <button
            :disabled="journalSaving"
            :style="{
              padding: '13px 0',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(135deg, #F97316 0%, #EAB308 100%)',
              color: 'white',
              fontSize: '14px',
              fontWeight: '700',
              cursor: journalSaving ? 'not-allowed' : 'pointer',
              fontFamily: 'inherit',
              opacity: journalSaving ? 0.6 : 1,
            }"
            type="button"
            @click="saveJournal"
          >
            振り返りを保存
          </button>
        </div>
      </div>

      <div v-else>
        <div style="background:rgba(255,255,255,.95);border-radius:18px;padding:20px">
          <div
            v-if="todayTasks.length === 0"
            style="text-align:center;color:#A8A29E;font-size:14px;padding:20px 0"
          >
            今日のタスクはまだありません
          </div>
          <div
            v-else
            style="display:flex;flex-direction:column;gap:10px"
          >
            <div
              v-for="task in todayTasks"
              :key="task.id"
              style="display:flex;align-items:center;gap:10px;
                padding:10px 12px;border-radius:12px;background:#FAFAF9"
            >
              <span
                :style="{
                  fontSize: '10px',
                  fontWeight: '700',
                  padding: '3px 7px',
                  borderRadius: '6px',
                  background: `${PRI_COLORS[task.pri]}22`,
                  color: PRI_COLORS[task.pri],
                  flexShrink: 0,
                }"
              >
                {{ PRI_LABELS[task.pri] }}
              </span>
              <span style="font-size:14px;color:#1C1917;flex:1">{{ task.text }}</span>
              <span
                v-if="task.time"
                style="font-size:11px;color:#A8A29E;flex-shrink:0"
              >
                {{ task.time }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      style="padding:16px 20px 36px;display:flex;align-items:center;
        justify-content:space-between;flex-shrink:0"
    >
      <button
        v-if="cardIndex > 0"
        style="padding:10px 20px;border-radius:12px;border:1.5px solid
          rgba(255,255,255,.5);background:transparent;color:white;
          font-size:13px;cursor:pointer;font-family:inherit"
        type="button"
        @click="cardIndex--"
      >
        ← 戻る
      </button>
      <div v-else />

      <div style="display:flex;gap:6px">
        <div
          v-for="i in 2"
          :key="i"
          :style="{
            width: cardIndex === i - 1 ? '20px' : '6px',
            height: '6px',
            borderRadius: '3px',
            background: cardIndex === i - 1 ? 'white' : 'rgba(255,255,255,.4)',
            transition: 'all .3s',
          }"
        />
      </div>

      <button
        :style="{
          padding: '10px 20px',
          borderRadius: '12px',
          border: 'none',
          background: 'white',
          color: '#EA580C',
          fontSize: '13px',
          fontWeight: '700',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }"
        type="button"
        @click="handleNext"
      >
        {{ cardIndex === 1 ? 'はじめる →' : '次へ →' }}
      </button>
    </div>
  </div>
</template>
