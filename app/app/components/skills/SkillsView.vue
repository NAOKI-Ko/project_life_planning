<script setup lang="ts">
import SkillTrendChart from '~/components/skills/SkillTrendChart.vue'
import { useGoalsStore } from '~/stores/goals'
import { useSkillsStore } from '~/stores/skills'
import { useUiStore } from '~/stores/ui'
import { todayStr } from '~/utils/date'
import type { Goal, Skill, SkillLog } from '~/types'

const goalsStore = useGoalsStore()
const skillsStore = useSkillsStore()
const ui = useUiStore()

const CHART_COLORS = [
  '#F97316',
  '#3B82F6',
  '#8B5CF6',
  '#16A34A',
  '#EAB308',
  '#EC4899',
] as const

function chartColor(idx: number) {
  return CHART_COLORS[idx % CHART_COLORS.length] ?? CHART_COLORS[0]
}

const showModal = ref(false)
const form = reactive({ label: '', tags: '' })

async function handleCreate() {
  if (!form.label.trim()) return
  const tags = form.tags
    .split(/[,、，]/)
    .map(t => t.trim())
    .filter(Boolean)
  await skillsStore.createSkill(form.label.trim(), tags)
  form.label = ''
  form.tags = ''
  showModal.value = false
  ui.showToast('✨ スキルを追加しました')
}

async function handleRemove(id: string) {
  if (!confirm('このスキルを削除しますか？')) return
  await skillsStore.removeSkill(id)
  ui.showToast('🗑️ スキルを削除しました')
}

function sumMinutes(log: SkillLog[], prefix: string) {
  return log
    .filter(l => l.date.startsWith(prefix))
    .reduce((s, l) => s + l.minutes, 0)
}

const thisMonth = todayStr().slice(0, 7)
const thisYear = todayStr().slice(0, 4)

function fmt(minutes: number) {
  if (minutes < 60) return `${minutes}分`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}時間${m}分` : `${h}時間`
}

function relatedGoals(skill: Skill): Goal[] {
  return goalsStore.goals.filter(goal =>
    goal.tags.some(tag => skill.tags.includes(tag)),
  )
}

function recentLogs(log: SkillLog[]): SkillLog[] {
  return [...log].reverse().slice(0, 3)
}

const inputStyle = {
  width: '100%',
  padding: '11px 14px',
  borderRadius: '12px',
  border: 'none',
  fontSize: '14px',
  fontFamily: 'inherit',
  outline: 'none',
  color: '#1C1917',
  background: 'rgba(234,88,12,.06)',
  boxSizing: 'border-box' as const,
}
</script>

<template>
  <div style="padding:12px 14px 30px;background:#FFF8F0;min-height:100%">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
      <div style="font-size:13px;font-weight:700;color:#1C1917">
        スキル一覧
      </div>
      <button
        style="padding:7px 14px;border-radius:20px;border:none;
          background:linear-gradient(135deg,#F97316,#EAB308);
          color:white;font-size:12px;font-weight:700;
          cursor:pointer;font-family:inherit"
        type="button"
        @click="showModal = true"
      >
        ＋ 追加
      </button>
    </div>

    <div
      v-if="skillsStore.skills.length === 0"
      style="text-align:center;padding:60px 0;color:#A8A29E;font-size:14px"
    >
      <div style="font-size:40px;margin-bottom:12px">
        ✨
      </div>
      <div>スキルがまだありません</div>
      <div style="font-size:12px;margin-top:6px">
        タスクを完了してXPを貯めよう
      </div>
    </div>

    <div
      v-for="(skill, idx) in skillsStore.skills"
      :key="skill.id"
      style="background:white;border-radius:16px;padding:14px;
        margin-bottom:10px;box-shadow:0 2px 14px rgba(28,25,23,.07)"
    >
      <div style="display:flex;align-items:flex-start;gap:11px;margin-bottom:10px">
        <div
          :style="{
            width: '46px',
            height: '46px',
            borderRadius: '50%',
            background: `linear-gradient(135deg, ${chartColor(idx)}, ${chartColor(idx + 2)})`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: `0 4px 10px ${chartColor(idx)}44`,
          }"
        >
          <div style="font-size:8px;color:rgba(255,255,255,.8);font-weight:600">
            Lv.
          </div>
          <div style="font-size:15px;font-weight:800;color:white;line-height:1">
            {{ skillsStore.calcLevel(skill.xp) }}
          </div>
        </div>

        <div style="flex:1;min-width:0">
          <div style="font-size:14px;font-weight:700;color:#1C1917;margin-bottom:1px">
            {{ skill.label }}
          </div>
          <div style="font-size:11px;color:#A8A29E">
            {{ skill.xp }} XP
          </div>

          <div style="margin-top:5px">
            <div
              style="height:5px;background:rgba(234,88,12,.08);
                border-radius:99px;overflow:hidden"
            >
              <div
                :style="{
                  height: '100%',
                  width: skillsStore.calcLevelPct(skill.xp) + '%',
                  background: chartColor(idx),
                  borderRadius: '99px',
                  transition: 'width .4s',
                }"
              />
            </div>
            <div style="font-size:9px;color:#A8A29E;margin-top:2px;text-align:right">
              次のLvまで {{ 50 - (skill.xp % 50) }} XP
            </div>
          </div>
        </div>

        <button
          style="background:none;border:none;color:#D6D3D1;
            font-size:18px;cursor:pointer;padding:2px;flex-shrink:0"
          type="button"
          @click="handleRemove(skill.id)"
        >
          ×
        </button>
      </div>

      <div
        v-if="skill.tags.length > 0"
        style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"
      >
        <span
          v-for="tag in skill.tags"
          :key="tag"
          style="font-size:10px;padding:3px 9px;border-radius:9px;
            background:#FFE4C4;color:#7C2D12;font-weight:600"
        >
          {{ tag }}
        </span>
      </div>

      <div
        v-if="relatedGoals(skill).length > 0"
        style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px"
      >
        <span style="font-size:10px;color:#A8A29E">関連目標:</span>
        <span
          v-for="goal in relatedGoals(skill)"
          :key="goal.id"
          style="font-size:10px;color:#EA580C;font-weight:600"
        >
          {{ goal.title }}
        </span>
      </div>

      <template v-if="skill.log.length > 0">
        <SkillTrendChart
          :log="skill.log"
          :color="chartColor(idx)"
        />

        <div
          style="display:flex;gap:16px;margin-top:8px;padding-top:8px;
            border-top:1px solid rgba(234,88,12,.07)"
        >
          <div>
            <div style="font-size:9px;color:#A8A29E;font-weight:600;margin-bottom:2px">
              今月
            </div>
            <div style="font-size:13px;font-weight:700;color:#1C1917">
              {{ fmt(sumMinutes(skill.log, thisMonth)) }}
            </div>
          </div>
          <div>
            <div style="font-size:9px;color:#A8A29E;font-weight:600;margin-bottom:2px">
              今年
            </div>
            <div style="font-size:13px;font-weight:700;color:#1C1917">
              {{ fmt(sumMinutes(skill.log, thisYear)) }}
            </div>
          </div>
        </div>

        <div style="margin-top:10px">
          <div
            style="font-size:10px;font-weight:700;color:#A8A29E;
              margin-bottom:5px"
          >
            最近の学習
          </div>
          <div
            v-for="log in recentLogs(skill.log)"
            :key="`${log.date}-${log.taskText}-${log.minutes}`"
            style="display:flex;align-items:center;justify-content:space-between;
              padding:4px 0;font-size:11px;
              border-top:1px solid rgba(234,88,12,.05)"
          >
            <span style="color:#78716C">{{ log.date }}</span>
            <span
              style="flex:1;overflow:hidden;text-overflow:ellipsis;
                white-space:nowrap;text-align:center;
                padding:0 8px;color:#1C1917"
            >
              {{ log.taskText }}
            </span>
            <span style="color:#EA580C;font-weight:600">
              +{{ log.minutes }}分
            </span>
          </div>
        </div>
      </template>

      <div
        v-else
        style="font-size:12px;color:#A8A29E;text-align:center;
          padding:12px 0"
      >
        タスクを完了するとここに表示されます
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
            border-radius:24px 24px 0 0;padding:24px 20px 40px"
        >
          <div
            style="width:36px;height:4px;border-radius:2px;
              background:#E7E5E4;margin:0 auto 20px"
          />
          <div
            style="font-size:16px;font-weight:700;
              color:#1C1917;margin-bottom:20px"
          >
            スキルを追加
          </div>

          <div style="margin-bottom:14px">
            <div
              style="font-size:12px;color:#78716C;
                font-weight:600;margin-bottom:6px"
            >
              スキル名 *
            </div>
            <input
              v-model="form.label"
              placeholder="例: 英語、プログラミング"
              :style="inputStyle"
            >
          </div>

          <div style="margin-bottom:24px">
            <div
              style="font-size:12px;color:#78716C;
                font-weight:600;margin-bottom:6px"
            >
              タグ（目標タグと一致するとXPが貯まる）
            </div>
            <input
              v-model="form.tags"
              placeholder="例: 英語, TOEIC（カンマ区切り）"
              :style="inputStyle"
            >
          </div>

          <button
            :disabled="!form.label.trim()"
            :style="{
              width: '100%',
              padding: '4px 4px 4px 22px',
              borderRadius: '30px',
              border: 'none',
              height: '50px',
              background: form.label.trim()
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : 'rgba(234,88,12,.15)',
              cursor: form.label.trim() ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: form.label.trim() ? 'white' : 'rgba(234,88,12,.4)',
              fontSize: '14px',
              fontWeight: '600',
              fontFamily: 'inherit',
              boxShadow: form.label.trim()
                ? '0 8px 22px rgba(234,88,12,.3)' : 'none',
            }"
            type="button"
            @click="handleCreate"
          >
            <span>スキルを追加する</span>
            <span
              :style="{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: form.label.trim()
                  ? 'rgba(255,255,255,.25)' : 'rgba(234,88,12,.12)',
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
                :stroke="form.label.trim() ? 'white' : 'rgba(234,88,12,.4)'"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
