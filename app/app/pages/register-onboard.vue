<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()
const { $repo } = useNuxtApp()

const STEPS = [
  {
    key: 'dream',
    q: 'あなたの夢や、叶えたいことは何ですか？',
    type: 'text' as const,
    placeholder: '例：世界一周旅行をしたい',
  },
  {
    key: 'birth',
    q: '生年月日を教えてください',
    type: 'date' as const,
    placeholder: '例：1990-04-01',
  },
  {
    key: 'targetYear',
    q: 'その夢を叶えたい年はいつですか？',
    type: 'number' as const,
    placeholder: `例：${new Date().getFullYear() + 5}`,
  },
  {
    key: 'remind',
    q: 'リマインドは必要ですか？',
    type: 'select' as const,
    options: ['はい、毎日お願い！', 'いいえ、自分で管理します'] as const,
  },
  {
    key: 'motivation',
    q: 'やる気はどのくらいですか？',
    type: 'select' as const,
    options: ['🔥 最高にやる気あり！', '😊 まあまあ前向き', '😅 とりあえずやってみる'] as const,
  },
] as const

type Step = typeof STEPS[number]

type StepKey = typeof STEPS[number]['key']
type Answers = Partial<Record<StepKey, string>>

const answers = reactive<Answers>({})
const currentStep = ref(0)
const visibleBubbles = ref<Array<{ type: 'q' | 'a', text: string }>>([
  { type: 'q', text: STEPS[0]!.q },
])
const inputVal = ref('')
const isFinishing = ref(false)

const currentStepDef = computed<Step>(() => STEPS[currentStep.value] ?? STEPS[0]!)

async function submitAnswer(val: string) {
  if (!val.trim() || isFinishing.value) return

  const step = currentStepDef.value
  answers[step.key] = val
  visibleBubbles.value.push({ type: 'a', text: val })
  inputVal.value = ''

  if (currentStep.value < STEPS.length - 1) {
    currentStep.value++
    await new Promise<void>(resolve => setTimeout(resolve, 400))
    visibleBubbles.value.push({ type: 'q', text: currentStepDef.value.q })
  } else {
    await finish()
  }
}

async function finish() {
  isFinishing.value = true
  try {
    const targetYear = Number(answers.targetYear ?? new Date().getFullYear() + 5)

    await $repo.profile.update({
      birthDate: answers.birth ?? '',
      targetAge: 90,
      healthAge: 75,
      remindersEnabled: answers.remind === 'はい、毎日お願い！',
    })

    const selfMember = await $repo.members.create({
      name: 'わたし',
      birth: answers.birth ?? '',
      rel: 'self',
    })

    await $repo.lifeGoals.create({
      text: answers.dream ?? '',
      theme: 'その他',
      targetYear: Number.isFinite(targetYear) ? targetYear : new Date().getFullYear() + 5,
      memberId: selfMember.id,
      done: false,
      doneYear: null,
    })

    auth.goToApp()
    await navigateTo('/app/memo')
  } finally {
    isFinishing.value = false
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
    }"
  >
    <div
      style="padding:52px 24px 12px;display:flex;flex-direction:column;
        align-items:center;gap:12px;flex-shrink:0"
    >
      <div style="font-size:22px;font-weight:800;color:white;letter-spacing:0">
        ASU.
      </div>
      <div style="display:flex;gap:6px">
        <div
          v-for="(_, i) in STEPS"
          :key="i"
          :style="{
            width: i === currentStep ? '20px' : '6px',
            height: '6px',
            borderRadius: '3px',
            background: i <= currentStep ? 'white' : 'rgba(255,255,255,.4)',
            transition: 'all .3s',
          }"
        />
      </div>
    </div>

    <div
      style="flex:1;overflow-y:auto;padding:16px 20px;display:flex;
        flex-direction:column;gap:10px"
    >
      <div
        v-for="(bubble, i) in visibleBubbles"
        :key="i"
        :style="{
          display: 'flex',
          justifyContent: bubble.type === 'q' ? 'flex-start' : 'flex-end',
        }"
      >
        <div
          :style="{
            maxWidth: '78%',
            padding: '12px 16px',
            borderRadius: bubble.type === 'q' ? '6px 18px 18px 18px' : '18px 18px 6px 18px',
            background: bubble.type === 'q' ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.25)',
            color: bubble.type === 'q' ? '#1C1917' : 'white',
            fontSize: '14px',
            lineHeight: '1.5',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 2px 10px rgba(0,0,0,.1)',
          }"
        >
          {{ bubble.text }}
        </div>
      </div>
    </div>

    <div
      style="padding:12px 20px 36px;flex-shrink:0;
        background:rgba(255,255,255,.08);backdrop-filter:blur(10px)"
    >
      <div
        v-if="currentStepDef.type === 'select'"
        style="display:flex;flex-direction:column;gap:8px"
      >
        <button
          v-for="opt in currentStepDef.options"
          :key="opt"
          :disabled="isFinishing"
          :style="{
            padding: '13px 16px',
            borderRadius: '14px',
            border: '1.5px solid rgba(255,255,255,.5)',
            background: 'rgba(255,255,255,.15)',
            color: 'white',
            fontSize: '14px',
            fontWeight: '600',
            cursor: isFinishing ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit',
            textAlign: 'left',
            backdropFilter: 'blur(4px)',
          }"
          type="button"
          @click="submitAnswer(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div
        v-else
        style="display:flex;gap:10px;align-items:center"
      >
        <input
          v-model="inputVal"
          :type="currentStepDef.type"
          :placeholder="'placeholder' in currentStepDef ? currentStepDef.placeholder : ''"
          :style="{
            flex: 1,
            padding: '13px 16px',
            borderRadius: '14px',
            border: '1.5px solid rgba(255,255,255,.5)',
            background: 'rgba(255,255,255,.15)',
            color: 'white',
            fontSize: '14px',
            fontFamily: 'inherit',
            outline: 'none',
          }"
          @keydown.enter="submitAnswer(inputVal)"
        >
        <button
          :disabled="!inputVal.trim() || isFinishing"
          :style="{
            width: '46px',
            height: '46px',
            borderRadius: '50%',
            border: 'none',
            background: inputVal.trim() ? 'white' : 'rgba(255,255,255,.3)',
            color: '#EA580C',
            fontSize: '18px',
            fontWeight: '700',
            cursor: inputVal.trim() && !isFinishing ? 'pointer' : 'not-allowed',
            flexShrink: 0,
          }"
          type="button"
          @click="submitAnswer(inputVal)"
        >
          →
        </button>
      </div>
    </div>
  </div>
</template>
