<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

const C = {
  p: '#EA580C',
  p2: '#EAB308',
  pD: '#7C2D12',
  pL: '#FFE4C4',
  ink: '#1C1917',
  ink3: '#78716C',
  ink4: '#A8A29E',
  border: 'rgba(234,88,12,.28)',
} as const

const GRAD = 'linear-gradient(135deg, #F97316 0%, #EAB308 100%)'

const auth = useAuthStore()

const mode = ref<'login' | 'register'>('login')
const email = ref('')
const password = ref('')
const name = ref('')

const tabs: Array<{ mode: 'login' | 'register', label: string }> = [
  { mode: 'login', label: 'ログイン' },
  { mode: 'register', label: '新規登録' },
]

const inputStyle = {
  width: '100%',
  padding: '13px 16px',
  border: 'none',
  borderRadius: '13px',
  fontSize: '13px',
  background: '#FFF3E0',
  color: C.ink,
  fontFamily: 'inherit',
  boxSizing: 'border-box' as const,
  outline: 'none',
  marginBottom: '8px',
  display: 'block',
}

async function handleSubmit() {
  if (mode.value === 'login') {
    await auth.login(email.value, password.value)
    await navigateTo('/onboard')
  } else {
    await auth.register(email.value, password.value)
    await navigateTo('/register-onboard')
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
      background: GRAD,
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
      fontFamily: '\'Hiragino Sans\', \'Helvetica Neue\', sans-serif',
    }"
  >
    <div
      style="position:absolute;width:220px;height:220px;border-radius:50%;
        background:rgba(255,255,255,.08);top:-60px;right:-60px;pointer-events:none"
    />
    <div
      style="position:absolute;width:160px;height:160px;border-radius:50%;
        background:rgba(255,255,255,.06);bottom:40px;left:-50px;pointer-events:none"
    />

    <div
      style="flex:1;display:flex;flex-direction:column;align-items:center;
        justify-content:center;padding:24px 26px;position:relative;z-index:1"
    >
      <div
        style="width:62px;height:62px;border-radius:18px;
          background:rgba(255,255,255,.18);display:flex;align-items:center;
          justify-content:center;margin-bottom:14px;backdrop-filter:blur(4px)"
      >
        <span style="font-size:24px;font-weight:800;color:white">A</span>
      </div>
      <div style="font-size:26px;font-weight:800;color:white;margin-bottom:4px;letter-spacing:0">
        ASU.
      </div>
      <div style="font-size:12px;color:rgba(255,255,255,.85);text-align:center;margin-bottom:28px">
        明日をちょっと、整える。
      </div>

      <div
        style="width:100%;background:white;border-radius:22px;padding:20px 18px;
          box-shadow:0 20px 50px rgba(30,27,58,.25)"
      >
        <div
          :style="{
            display: 'flex',
            background: C.pL,
            borderRadius: '11px',
            padding: '3px',
            marginBottom: '18px',
            gap: '2px',
          }"
        >
          <button
            v-for="tab in tabs"
            :key="tab.mode"
            :style="{
              flex: 1,
              padding: '8px 0',
              borderRadius: '9px',
              border: 'none',
              background: mode === tab.mode ? 'white' : 'transparent',
              color: mode === tab.mode ? C.p : C.ink3,
              fontSize: '13px',
              fontWeight: mode === tab.mode ? '700' : '400',
              cursor: 'pointer',
              fontFamily: 'inherit',
              boxShadow: mode === tab.mode ? '0 2px 6px rgba(91,95,239,.18)' : 'none',
              transition: 'all .2s',
            }"
            type="button"
            @click="mode = tab.mode"
          >
            {{ tab.label }}
          </button>
        </div>

        <div style="display:flex;flex-direction:column;margin-bottom:18px">
          <input
            v-if="mode === 'register'"
            v-model="name"
            placeholder="ニックネーム"
            :style="inputStyle"
          >
          <input
            v-model="email"
            placeholder="メールアドレス"
            type="email"
            :style="inputStyle"
          >
          <input
            v-model="password"
            placeholder="パスワード"
            type="password"
            :style="{ ...inputStyle, marginBottom: '0' }"
          >
        </div>

        <button
          :disabled="auth.isLoading"
          :style="{
            width: '100%',
            padding: '14px 0',
            borderRadius: '14px',
            border: 'none',
            background: auth.isLoading ? 'rgba(234,88,12,.4)' : GRAD,
            color: 'white',
            fontSize: '15px',
            fontWeight: '700',
            cursor: auth.isLoading ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit',
          }"
          type="button"
          @click="handleSubmit"
        >
          {{ mode === 'login' ? 'ログイン' : '次へ' }}
        </button>

        <div v-if="mode === 'login'" style="text-align:center;margin-top:12px">
          <button
            :style="{
              background: 'none',
              border: 'none',
              fontSize: '11px',
              color: C.ink4,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }"
            type="button"
          >
            パスワードをお忘れですか？
          </button>
        </div>
      </div>
    </div>

    <div
      style="padding:6px 28px 26px;text-align:center;font-size:10px;
        color:rgba(255,255,255,.7);position:relative;z-index:1"
    >
      続けることでプライバシーポリシーと利用規約に同意します
    </div>
  </div>
</template>
