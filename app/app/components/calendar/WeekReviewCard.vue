<script setup lang="ts">
import { useGoalsStore } from '~/stores/goals'
import { useJournalStore } from '~/stores/journal'
import { useUiStore } from '~/stores/ui'
import type { WeekReview } from '~/types'

const props = defineProps<{
  selDate: string
  weekStart: string
}>()

const goalsStore = useGoalsStore()
const journalStore = useJournalStore()
const ui = useUiStore()

const weekReview = ref<WeekReview | null>(null)
const editing = ref(true)
const draft = reactive({
  check: '',
  act: '',
})

function syncDraft(review: WeekReview | null) {
  weekReview.value = review
  editing.value = !review?.saved
  draft.check = review?.check ?? ''
  draft.act = review?.act ?? ''
}

watch(
  () => props.weekStart,
  async weekStart => syncDraft(await journalStore.getWeekReview(weekStart)),
  { immediate: true },
)

async function save() {
  const saved = await journalStore.upsertWeekReview({
    id: props.weekStart,
    weekStartDate: props.weekStart,
    check: draft.check,
    act: draft.act,
    saved: true,
  })
  syncDraft(saved)
  ui.showToast('📊 PDCAを保存しました')
}
</script>

<template>
  <div
    style="border-radius:18px;background:rgba(180,83,9,.08);
      padding:15px;margin-bottom:14px"
  >
    <div style="font-size:12px;font-weight:700;color:#B45309;margin-bottom:11px">
      🔄 今週のPDCA振り返り（{{ weekStart.slice(5).replace('-', '/') }}〜{{ selDate.slice(5).replace('-', '/') }}）
    </div>

    <div v-if="goalsStore.goalsWithProg.length > 0" style="margin-bottom:13px">
      <div style="font-size:10px;font-weight:700;color:#A8A29E;margin-bottom:6px">
        🎯 目標の進捗（Check）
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
      </div>
    </div>

    <div v-if="editing" style="display:flex;flex-direction:column;gap:9px">
      <div>
        <div style="font-size:10px;font-weight:700;color:#A8A29E;margin-bottom:4px">
          ✅ Check：今週できたこと・気づき
        </div>
        <textarea
          v-model="draft.check"
          rows="2"
          placeholder="今週やってみて分かったこと…"
          style="width:100%;padding:8px 10px;border:none;border-radius:10px;
            font-size:12px;resize:none;font-family:inherit;color:#1C1917;
            background:white;box-sizing:border-box"
        />
      </div>
      <div>
        <div style="font-size:10px;font-weight:700;color:#A8A29E;margin-bottom:4px">
          🚀 Act：来週やること
        </div>
        <textarea
          v-model="draft.act"
          rows="2"
          placeholder="来週試したい行動…"
          style="width:100%;padding:8px 10px;border:none;border-radius:10px;
            font-size:12px;resize:none;font-family:inherit;color:#1C1917;
            background:white;box-sizing:border-box"
        />
      </div>
      <button
        :disabled="!draft.check.trim() && !draft.act.trim()"
        :style="{
          padding: '10px 0',
          borderRadius: '12px',
          border: 'none',
          background: (draft.check.trim() || draft.act.trim())
            ? '#B45309' : 'rgba(180,83,9,.2)',
          color: 'white',
          fontSize: '12px',
          fontWeight: '700',
          cursor: (draft.check.trim() || draft.act.trim())
            ? 'pointer' : 'not-allowed',
          fontFamily: 'inherit',
        }"
        type="button"
        @click="save"
      >
        PDCAを保存
      </button>
    </div>

    <div v-else style="display:flex;flex-direction:column;gap:8px">
      <div
        v-if="weekReview?.check"
        style="padding:9px 11px;background:white;border-radius:10px"
      >
        <div style="font-size:9px;font-weight:700;color:#A8A29E;margin-bottom:2px">
          ✅ Check
        </div>
        <div style="font-size:12px;color:#44403C;line-height:1.5">
          {{ weekReview.check }}
        </div>
      </div>
      <div
        v-if="weekReview?.act"
        style="padding:9px 11px;background:white;border-radius:10px"
      >
        <div style="font-size:9px;font-weight:700;color:#A8A29E;margin-bottom:2px">
          🚀 Act
        </div>
        <div style="font-size:12px;color:#44403C;line-height:1.5">
          {{ weekReview.act }}
        </div>
      </div>
      <button
        style="font-size:11px;color:#B45309;background:none;border:none;
          cursor:pointer;font-family:inherit;font-weight:700;text-align:right"
        type="button"
        @click="editing = true"
      >
        編集する ✎
      </button>
    </div>
  </div>
</template>
