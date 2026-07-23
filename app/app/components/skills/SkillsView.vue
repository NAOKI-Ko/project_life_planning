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

const COLORS = ['#EA580C', '#0284C7', '#DB2777', '#15803D', '#9333EA', '#0D9488'] as const
const showModal = ref(false)
const form = reactive({ label: '', tags: '' })

function color(index: number): string { return COLORS[index % COLORS.length] ?? '#EA580C' }
function sum(log: SkillLog[], prefix: string): number { return log.filter(item => item.date.startsWith(prefix)).reduce((total, item) => total + item.minutes, 0) }
function formatMinutes(minutes: number): string { return minutes < 60 ? `${minutes}分` : `${(minutes / 60).toFixed(1)}h` }
function relatedGoals(skill: Skill): Goal[] { return goalsStore.goals.filter(goal => goal.tags.some(tag => skill.tags.includes(tag))) }

async function createSkill() {
  if (!form.label.trim()) return
  const tags = form.tags.split(/[,　、\s]+/).map(tag => tag.trim()).filter(Boolean)
  await skillsStore.createSkill(form.label.trim(), tags)
  form.label = ''
  form.tags = ''
  showModal.value = false
}

async function removeSkill(skill: Skill) {
  const confirmed = await ui.confirmModal({ title: 'スキルを削除しますか？', message: `「${skill.label}」のXPと学習ログも削除されます。` })
  if (confirmed) await skillsStore.removeSkill(skill.id)
}
</script>

<template>
  <div>
    <div class="heading"><strong>スキル一覧</strong><button type="button" @click="showModal = true">＋ 追加</button></div>
    <div v-if="!skillsStore.skills.length" class="empty">スキルを追加してみましょう！</div>
    <article v-for="(skill, index) in skillsStore.skills" :key="skill.id" class="card">
      <div class="card-head">
        <div><div class="skill-name">{{ skill.label }}</div><div class="xp">Lv.{{ skillsStore.calcLevel(skill.xp) }} · XP {{ skill.xp }}</div></div>
        <div class="level-wrap"><div class="level" :style="{ background: `linear-gradient(135deg, ${color(index)} 0%, #EAB308 100%)` }">L{{ skillsStore.calcLevel(skill.xp) }}</div><button type="button" @click="removeSkill(skill)">×</button></div>
      </div>
      <div class="progress"><span :style="{ width: `${skillsStore.calcLevelPct(skill.xp)}%`, background: color(index) }" /></div>
      <template v-if="skill.log.length">
        <SkillTrendChart :log="skill.log" :color="color(index)" />
        <div class="totals">
          <div :style="{ background: `${color(index)}14` }"><strong :style="{ color: color(index) }">{{ formatMinutes(sum(skill.log, todayStr().slice(0, 7))) }}</strong><span>今月</span></div>
          <div :style="{ background: `${color(index)}14` }"><strong :style="{ color: color(index) }">{{ formatMinutes(sum(skill.log, todayStr().slice(0, 4))) }}</strong><span>今年</span></div>
        </div>
      </template>
      <div v-else class="no-log">タスクを完了するとここに学習時間の推移が表示されます</div>
      <div v-if="skill.tags.length" class="tags"><span v-for="tag in skill.tags" :key="tag">#{{ tag }}</span></div>
      <div v-if="relatedGoals(skill).length" class="goals">🎯 {{ relatedGoals(skill).map(goal => goal.title).join(' · ') }}</div>
    </article>

    <Teleport to="body">
      <div v-if="showModal" class="overlay" @click.self="showModal = false">
        <div class="sheet"><div class="handle" /><div class="sheet-title">スキルを追加</div>
          <label>スキル名</label><input v-model="form.label" autofocus placeholder="例：英語、プログラミング">
          <label>タグ（カンマ区切り・目標と紐づけ）</label><input v-model="form.tags" placeholder="例：英語, TOEIC">
          <div class="actions"><button type="button" class="cancel" @click="showModal = false">キャンセル</button><button type="button" class="save" :disabled="!form.label.trim()" @click="createSkill">追加</button></div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.heading strong{font-size:13px;color:#1C1917}.heading button{padding:5px 13px;font-size:11px;background:linear-gradient(135deg,#F97316,#EAB308);color:white;border:none;border-radius:11px;cursor:pointer;font-family:inherit;font-weight:700}.empty{text-align:center;padding:34px 0;font-size:13px;color:#A8A29E}.card{padding:14px;box-shadow:0 2px 14px rgba(28,25,23,.07);border-radius:16px;margin-bottom:10px;background:white}.card-head{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:9px}.skill-name{font-size:15px;font-weight:700;color:#1C1917}.xp{font-size:10px;color:#A8A29E;margin-top:2px}.level-wrap{display:flex;align-items:center;gap:7px}.level{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:white}.level-wrap button{background:none;border:none;cursor:pointer;font-size:14px;color:#A8A29E;padding:0}.progress{height:6px;background:rgba(91,95,239,.08);border-radius:99px;overflow:hidden}.progress span{display:block;height:100%;border-radius:99px}.totals{display:flex;gap:8px;margin-top:8px}.totals div{flex:1;padding:6px;border-radius:10px;text-align:center}.totals strong{display:block;font-size:11px;font-weight:800}.totals span{font-size:9px;color:#A8A29E}.no-log{font-size:10px;color:#A8A29E;text-align:center;padding:10px 0}.tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:9px}.tags span{padding:2px 9px;border-radius:9px;font-size:10px;background:#BBF7D0;color:#15803D;font-weight:600}.goals{font-size:10px;color:#EA580C;margin-top:8px;font-weight:600}.overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:250;display:flex;align-items:flex-end;justify-content:center}.sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-width:430px;padding:18px 18px 32px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 16px}.sheet-title{font-size:16px;font-weight:700;color:#1C1917;margin-bottom:16px}.sheet label{font-size:11px;font-weight:600;color:#A8A29E;display:block;margin:12px 0 5px}.sheet input{width:100%;padding:10px 12px;border:none;background:#FFF3E0;border-radius:12px;font-size:13px;font-family:inherit;color:#1C1917;box-sizing:border-box}.actions{display:flex;gap:8px;margin-top:18px}.actions button{padding:11px 16px;border:none;border-radius:13px;font-size:13px;cursor:pointer;font-family:inherit}.cancel{background:#FFE4C4;color:#78716C}.save{flex:1;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.save:disabled{background:rgba(91,95,239,.15);color:rgba(91,95,239,.4)}
</style>
