<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useGoalsStore } from '~/stores/goals'
import { useProfileStore } from '~/stores/profile'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import { calcAge } from '~/utils/lifespan'
import type { Member, Relation } from '~/types'

definePageMeta({ layout: 'app' })

type Page = null | 'profile' | 'contact' | 'privacy' | 'terms'

interface StatItem {
  pct: number
  label: string
  color: string
}

interface SupportItem {
  icon: string
  label: string
  target: Exclude<Page, null | 'profile'>
}

const auth = useAuthStore()
const profileStore = useProfileStore()
const tasksStore = useTasksStore()
const goalsStore = useGoalsStore()
const ui = useUiStore()

const page = ref<Page>(null)
const showMemberModal = ref(false)
const contactSent = ref(false)

const profileForm = reactive({
  birthDate: '',
  targetAge: 90,
  healthAge: 75,
})

const memberForm = reactive({
  name: '',
  birth: '',
  rel: 'other' as Relation,
})

const contactForm = reactive({
  category: 'バグ報告',
  name: '',
  email: '',
  body: '',
})

onMounted(async () => {
  await Promise.all([
    profileStore.load(),
    tasksStore.load(),
    goalsStore.load(),
  ])
})

const stats = computed(() => {
  const allTasks = tasksStore.tasks
  const routineTasks = allTasks.filter(task => task.routine)
  const goalProg = goalsStore.goalsWithProg.length > 0
    ? Math.round(
        goalsStore.goalsWithProg.reduce(
          (sum, goal) => sum + goal.calcedProg,
          0,
        ) / goalsStore.goalsWithProg.length,
      )
    : 0
  const taskDoneRate = allTasks.length > 0
    ? Math.round((allTasks.filter(task => task.done).length / allTasks.length) * 100)
    : 0
  const routineRate = routineTasks.length > 0
    ? Math.round(
        (routineTasks.filter(task => task.done).length / routineTasks.length) * 100,
      )
    : 0
  return { goalProg, taskDoneRate, routineRate }
})

const statItems = computed<StatItem[]>(() => [
  { pct: stats.value.goalProg, label: '目標達成率', color: '#EA580C' },
  { pct: stats.value.taskDoneRate, label: 'タスク完了率', color: '#3B82F6' },
  { pct: stats.value.routineRate, label: 'ルーティン継続率', color: '#16A34A' },
])

function openProfile() {
  profileForm.birthDate = profileStore.profile.birthDate
  profileForm.targetAge = profileStore.profile.targetAge
  profileForm.healthAge = profileStore.profile.healthAge
  page.value = 'profile'
}

watch(
  () => profileForm.targetAge,
  (val) => {
    if (profileForm.healthAge > val) profileForm.healthAge = val
  },
)

async function saveProfile() {
  await profileStore.updateProfile({
    birthDate: profileForm.birthDate,
    targetAge: profileForm.targetAge,
    healthAge: profileForm.healthAge,
  })
  ui.showToast('✅ プロフィールを保存しました')
  page.value = null
}

async function handleAddMember() {
  if (!memberForm.name.trim()) return
  await profileStore.addMember({
    name: memberForm.name.trim(),
    birth: memberForm.birth,
    rel: memberForm.rel,
  })
  memberForm.name = ''
  memberForm.birth = ''
  memberForm.rel = 'other'
  showMemberModal.value = false
  ui.showToast('👤 メンバーを追加しました')
}

async function handleRemoveMember(id: string) {
  if (!confirm('このメンバーを削除しますか？')) return
  await profileStore.removeMember(id)
  ui.showToast('🗑️ 削除しました')
}

async function toggleNotification() {
  await profileStore.updateProfile({
    remindersEnabled: !profileStore.profile.remindersEnabled,
  })
}

async function handleLogout() {
  if (!confirm('ログアウトしますか？')) return
  await auth.logout()
  await navigateTo('/login')
}

async function handleDeleteAccount() {
  if (!confirm('アカウントを削除しますか？\nすべてのデータが消去されます。')) return
  if (!confirm('本当に削除しますか？この操作は取り消せません。')) return
  await auth.logout()
  await navigateTo('/login')
  ui.showToast('データ削除はアダプター実装後に有効になります')
}

function handleContact() {
  if (!contactForm.body.trim()) return
  contactSent.value = true
  ui.showToast('📨 お問い合わせを送信しました')
}

const REL_OPTIONS: Array<{ value: Relation, label: string }> = [
  { value: 'partner', label: 'パートナー' },
  { value: 'child', label: 'お子さん' },
  { value: 'parent', label: '親' },
  { value: 'sibling', label: '兄弟姉妹' },
  { value: 'other', label: 'その他' },
]

const REL_LABELS: Record<Relation, string> = {
  self: '本人',
  partner: 'パートナー',
  child: 'お子さん',
  parent: '親',
  sibling: '兄弟姉妹',
  other: 'その他',
}

const SUPPORT_ITEMS: SupportItem[] = [
  { icon: '📨', label: 'お問い合わせ', target: 'contact' },
  { icon: '🔒', label: 'プライバシーポリシー', target: 'privacy' },
  { icon: '📄', label: '利用規約', target: 'terms' },
]

const CONTACT_CATEGORIES = [
  'バグ報告',
  '機能のご要望',
  '使い方のご質問',
  'その他',
] as const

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

const softInputStyle = {
  ...inputStyle,
  border: 'none',
  background: 'rgba(234,88,12,.06)',
}

function ringDasharray(pct: number, r = 28): string {
  const circ = 2 * Math.PI * r
  return `${(pct / 100) * circ} ${circ}`
}

function pageTitle(value: Exclude<Page, null>): string {
  if (value === 'profile') return 'プロフィール設定'
  if (value === 'contact') return 'お問い合わせ'
  if (value === 'privacy') return 'プライバシーポリシー'
  return '利用規約'
}

function memberIcon(member: Member): string {
  if (member.rel === 'self') return '👤'
  if (member.rel === 'partner') return '💑'
  if (member.rel === 'child') return '👶'
  return '👥'
}
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%;background:#FFF8F0">
    <div
      v-if="page"
      style="display:flex;align-items:center;gap:12px;padding:12px 16px;
        background:white;border-bottom:1px solid #F5F5F4;flex-shrink:0"
    >
      <button
        style="background:none;border:none;font-size:20px;
          cursor:pointer;color:#78716C;padding:4px"
        type="button"
        @click="page = null"
      >
        ‹
      </button>
      <div style="font-size:16px;font-weight:700;color:#1C1917">
        {{ pageTitle(page) }}
      </div>
    </div>

    <div
      v-if="!page"
      style="flex:1;overflow-y:auto"
    >
      <div
        style="background:linear-gradient(135deg,#F97316,#EAB308);
          padding:28px 20px 20px;position:relative;overflow:hidden"
      >
        <div
          style="position:absolute;width:180px;height:180px;border-radius:50%;
            background:rgba(255,255,255,.08);top:-60px;right:-40px"
        />
        <div style="position:relative;z-index:1">
          <div
            style="width:56px;height:56px;border-radius:18px;
              background:rgba(255,255,255,.22);display:flex;
              align-items:center;justify-content:center;font-size:24px;
              margin-bottom:10px;backdrop-filter:blur(4px)"
          >
            😊
          </div>
          <div
            style="font-size:20px;font-weight:800;color:white;
              letter-spacing:-.3px;margin-bottom:2px"
          >
            {{ profileStore.selfMember?.name ?? 'ユーザー' }}
          </div>
          <div
            v-if="profileStore.profile.birthDate"
            style="font-size:11px;color:rgba(255,255,255,.8)"
          >
            {{ calcAge(profileStore.profile.birthDate) }}歳
            ・目標{{ profileStore.profile.targetAge }}歳まで
          </div>
        </div>
      </div>

      <div
        style="background:white;padding:20px 16px;
          display:flex;justify-content:space-around;
          border-bottom:1px solid #F5F5F4"
      >
        <div
          v-for="item in statItems"
          :key="item.label"
          style="display:flex;flex-direction:column;align-items:center;gap:6px"
        >
          <svg width="68" height="68" viewBox="0 0 68 68">
            <circle
              cx="34"
              cy="34"
              r="28"
              fill="none"
              stroke="rgba(91,95,239,.1)"
              stroke-width="6"
            />
            <circle
              cx="34"
              cy="34"
              r="28"
              fill="none"
              :stroke="item.color"
              stroke-width="6"
              stroke-linecap="round"
              :stroke-dasharray="ringDasharray(item.pct)"
              stroke-dashoffset="0"
              transform="rotate(-90 34 34)"
            />
            <text
              x="34"
              y="34"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="13"
              font-weight="700"
              :fill="item.color"
            >
              {{ item.pct }}%
            </text>
          </svg>
          <div style="font-size:10px;color:#A8A29E;font-weight:600;text-align:center">
            {{ item.label }}
          </div>
        </div>
      </div>

      <div style="padding:16px;display:flex;flex-direction:column;gap:10px">
        <div
          style="background:white;border-radius:16px;overflow:hidden;
            box-shadow:0 2px 14px rgba(28,25,23,.07)"
        >
          <div
            style="padding:12px 16px 8px;font-size:11px;
              font-weight:700;color:#A8A29E;letter-spacing:.5px"
          >
            プロフィール
          </div>
          <button
            style="width:100%;display:flex;align-items:center;gap:12px;
              padding:13px 16px;border:none;border-bottom:1px solid #F5F5F4;
              background:none;
              cursor:pointer;font-family:inherit;text-align:left"
            type="button"
            @click="openProfile"
          >
            <span style="font-size:18px">⚙️</span>
            <span style="flex:1;font-size:14px;color:#1C1917;font-weight:600">
              ユーザープロフィール設定
            </span>
            <span style="color:#A8A29E">›</span>
          </button>
        </div>

        <div
          style="background:white;border-radius:16px;overflow:hidden;
            box-shadow:0 2px 14px rgba(28,25,23,.07)"
        >
          <div
            style="padding:12px 16px 8px;font-size:11px;
              font-weight:700;color:#A8A29E;letter-spacing:.5px"
          >
            通知
          </div>
          <div
            style="display:flex;align-items:center;gap:12px;
              padding:13px 16px;border-bottom:1px solid #F5F5F4"
          >
            <span style="font-size:18px">🔔</span>
            <div style="flex:1">
              <div style="font-size:14px;color:#1C1917;font-weight:600">
                リマインド通知
              </div>
              <div style="font-size:11px;color:#A8A29E;margin-top:2px">
                毎日のタスクリマインドを受け取る
              </div>
            </div>
            <button
              :style="{
                width: '38px',
                height: '22px',
                borderRadius: '11px',
                border: 'none',
                background: profileStore.profile.remindersEnabled
                  ? 'linear-gradient(135deg,#F97316,#EAB308)'
                  : 'rgba(234,88,12,.15)',
                cursor: 'pointer',
                position: 'relative',
                transition: 'background .2s',
                flexShrink: 0,
              }"
              type="button"
              @click="toggleNotification"
            >
              <div
                :style="{
                  position: 'absolute',
                  top: '2px',
                  left: profileStore.profile.remindersEnabled ? '18px' : '2px',
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  background: 'white',
                  transition: 'left .2s',
                  boxShadow: '0 1px 3px rgba(0,0,0,.2)',
                }"
              />
            </button>
          </div>
        </div>

        <div
          style="background:white;border-radius:16px;overflow:hidden;
            box-shadow:0 2px 14px rgba(28,25,23,.07)"
        >
          <div
            style="padding:12px 16px 8px;font-size:11px;
              font-weight:700;color:#A8A29E;letter-spacing:.5px"
          >
            サポート
          </div>
          <button
            v-for="item in SUPPORT_ITEMS"
            :key="item.label"
            style="width:100%;display:flex;align-items:center;gap:12px;
              padding:13px 16px;border:none;border-bottom:1px solid #F5F5F4;
              background:none;cursor:pointer;font-family:inherit;text-align:left"
            type="button"
            @click="page = item.target"
          >
            <span style="font-size:18px">{{ item.icon }}</span>
            <span style="flex:1;font-size:14px;color:#1C1917;font-weight:600">
              {{ item.label }}
            </span>
            <span style="color:#A8A29E">›</span>
          </button>
        </div>

        <div
          style="background:white;border-radius:16px;overflow:hidden;
            box-shadow:0 2px 14px rgba(28,25,23,.07)"
        >
          <div
            style="padding:12px 16px 8px;font-size:11px;
              font-weight:700;color:#A8A29E;letter-spacing:.5px"
          >
            アカウント
          </div>
          <button
            style="width:100%;display:flex;align-items:center;gap:12px;
              padding:13px 16px;border:none;border-bottom:1px solid #F5F5F4;
              background:none;
              cursor:pointer;font-family:inherit;text-align:left"
            type="button"
            @click="handleLogout"
          >
            <span style="font-size:18px">🚪</span>
            <span style="flex:1;font-size:14px;color:#EA580C;font-weight:600">
              ログアウト
            </span>
          </button>
          <button
            style="width:100%;display:flex;align-items:center;gap:12px;
              padding:13px 16px;border:none;border-bottom:1px solid #F5F5F4;
              background:none;cursor:pointer;font-family:inherit;text-align:left"
            type="button"
            @click="handleDeleteAccount"
          >
            <span style="font-size:18px">🗑️</span>
            <span style="flex:1;font-size:14px;color:#DC2626;font-weight:600">
              アカウントを削除する
            </span>
          </button>
        </div>

        <div style="text-align:center;padding:8px 0">
          <span style="font-size:11px;color:#D6D3D1">
            ASU. v0.1.0
          </span>
        </div>
      </div>
    </div>

    <div
      v-else-if="page === 'profile'"
      style="flex:1;overflow-y:auto;padding:16px;
        display:flex;flex-direction:column;gap:16px"
    >
      <div
        style="background:white;border-radius:16px;padding:16px;
          box-shadow:0 2px 8px rgba(0,0,0,.06)"
      >
        <div style="font-size:14px;font-weight:700;color:#1C1917;margin-bottom:14px">
          基本情報
        </div>

        <div style="margin-bottom:12px">
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            生年月日
          </div>
          <input
            v-model="profileForm.birthDate"
            type="date"
            :style="softInputStyle"
          >
        </div>

        <div style="margin-bottom:12px">
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            目標寿命: {{ profileForm.targetAge }}歳
          </div>
          <input
            v-model.number="profileForm.targetAge"
            type="range"
            min="50"
            max="120"
            style="width:100%;accent-color:#EA580C"
          >
          <div
            style="display:flex;justify-content:space-between;
              font-size:10px;color:#A8A29E;margin-top:2px"
          >
            <span>50歳</span>
            <span>120歳</span>
          </div>
        </div>

        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            健康寿命: {{ profileForm.healthAge }}歳
          </div>
          <input
            v-model.number="profileForm.healthAge"
            type="range"
            min="40"
            :max="profileForm.targetAge"
            style="width:100%;accent-color:#16A34A"
          >
          <div
            style="display:flex;justify-content:space-between;
              font-size:10px;color:#A8A29E;margin-top:2px"
          >
            <span>40歳</span>
            <span>{{ profileForm.targetAge }}歳</span>
          </div>
        </div>
      </div>

      <div
        style="background:white;border-radius:16px;padding:16px;
          box-shadow:0 2px 8px rgba(0,0,0,.06)"
      >
        <div
          style="display:flex;align-items:center;justify-content:space-between;
            margin-bottom:14px"
        >
          <div style="font-size:14px;font-weight:700;color:#1C1917">
            家族・メンバー
          </div>
          <button
            style="padding:6px 14px;border-radius:20px;border:none;
              background:linear-gradient(135deg,#F97316,#EAB308);
              color:white;font-size:12px;font-weight:700;
              cursor:pointer;font-family:inherit"
            type="button"
            @click="showMemberModal = true"
          >
            ＋ 追加
          </button>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px">
          <div
            v-for="member in profileStore.members"
            :key="member.id"
            style="display:flex;align-items:center;gap:10px;
              padding:10px 12px;background:#FAFAF9;border-radius:12px"
          >
            <div
              style="width:36px;height:36px;border-radius:50%;
                background:linear-gradient(135deg,#F97316,#EAB308);
                display:flex;align-items:center;justify-content:center;
                font-size:16px;flex-shrink:0"
            >
              {{ memberIcon(member) }}
            </div>
            <div style="flex:1">
              <div style="font-size:13px;font-weight:600;color:#1C1917">
                {{ member.name }}
              </div>
              <div style="font-size:11px;color:#A8A29E;margin-top:1px">
                {{ REL_LABELS[member.rel] }}
                <span v-if="member.birth">
                  · {{ calcAge(member.birth) }}歳
                </span>
              </div>
            </div>
            <button
              v-if="member.rel !== 'self'"
              style="background:none;border:none;color:#D6D3D1;
                font-size:18px;cursor:pointer;padding:4px"
              type="button"
              @click="handleRemoveMember(member.id)"
            >
              ×
            </button>
            <span
              v-else
              style="font-size:10px;color:#A8A29E;padding:4px 8px;
                background:#F5F5F4;border-radius:8px"
            >
              本人
            </span>
          </div>
        </div>
      </div>

      <button
        style="width:100%;padding:4px 4px 4px 22px;border-radius:30px;
          border:none;height:50px;
          background:linear-gradient(135deg,#F97316,#EAB308);
          color:white;font-size:14px;font-weight:600;
          cursor:pointer;font-family:inherit;display:flex;align-items:center;
          justify-content:space-between;box-shadow:0 8px 22px rgba(234,88,12,.3)"
        type="button"
        @click="saveProfile"
      >
        <span>プロフィールを保存する</span>
        <span
          style="width:38px;height:38px;border-radius:50%;
            background:rgba(255,255,255,.24);display:flex;
            align-items:center;justify-content:center;flex-shrink:0"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 12h14M13 6l6 6-6 6"
              stroke="white"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
      </button>
    </div>

    <div
      v-else-if="page === 'contact'"
      style="flex:1;overflow-y:auto;padding:16px"
    >
      <div
        v-if="contactSent"
        style="text-align:center;padding:60px 20px"
      >
        <div style="font-size:48px;margin-bottom:16px">
          📨
        </div>
        <div style="font-size:18px;font-weight:700;color:#1C1917;margin-bottom:8px">
          送信完了
        </div>
        <div style="font-size:14px;color:#A8A29E">
          お問い合わせを受け付けました。<br>返信までしばらくお待ちください。
        </div>
      </div>

      <div
        v-else
        style="display:flex;flex-direction:column;gap:14px"
      >
        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:8px">
            カテゴリ
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button
              v-for="cat in CONTACT_CATEGORIES"
              :key="cat"
              :style="{
                padding: '7px 14px',
                borderRadius: '20px',
                border: '1.5px solid',
                borderColor: contactForm.category === cat
                  ? '#EA580C' : 'rgba(234,88,12,.2)',
                background: contactForm.category === cat
                  ? '#FFF3E0' : 'white',
                color: contactForm.category === cat ? '#EA580C' : '#78716C',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }"
              type="button"
              @click="contactForm.category = cat"
            >
              {{ cat }}
            </button>
          </div>
        </div>

        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            お名前
          </div>
          <input v-model="contactForm.name" placeholder="山田 太郎" :style="inputStyle">
        </div>

        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            メールアドレス
          </div>
          <input
            v-model="contactForm.email"
            type="email"
            placeholder="example@email.com"
            :style="inputStyle"
          >
        </div>

        <div>
          <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
            お問い合わせ内容 *
          </div>
          <textarea
            v-model="contactForm.body"
            rows="6"
            placeholder="お問い合わせ内容を入力してください..."
            :style="{ ...inputStyle, resize: 'none' }"
          />
        </div>

        <button
          :disabled="!contactForm.body.trim()"
          :style="{
            width: '100%',
            padding: '14px 0',
            borderRadius: '14px',
            border: 'none',
            background: contactForm.body.trim()
              ? 'linear-gradient(135deg,#F97316,#EAB308)'
              : '#E7E5E4',
            color: contactForm.body.trim() ? 'white' : '#A8A29E',
            fontSize: '15px',
            fontWeight: '700',
            cursor: contactForm.body.trim() ? 'pointer' : 'not-allowed',
            fontFamily: 'inherit',
          }"
          type="button"
          @click="handleContact"
        >
          送信する
        </button>
      </div>
    </div>

    <div
      v-else-if="page === 'privacy' || page === 'terms'"
      style="flex:1;overflow-y:auto;padding:20px 16px"
    >
      <div style="font-size:14px;color:#78716C;line-height:1.8">
        <p v-if="page === 'privacy'">
          ASU.は、ユーザーの個人情報を適切に管理します。
          収集する情報はアプリの機能提供のみに使用し、第三者への提供は行いません。
          詳細は正式公開時に掲載いたします。
        </p>
        <p v-else>
          ASU.のご利用にあたっては、本利用規約に同意いただく必要があります。
          不正利用や他者への迷惑行為は禁止されています。
          詳細は正式公開時に掲載いたします。
        </p>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="showMemberModal"
        style="position:fixed;inset:0;background:rgba(0,0,0,.5);
          z-index:200;display:flex;align-items:flex-end;justify-content:center"
        @click.self="showMemberModal = false"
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
            メンバーを追加
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              名前 *
            </div>
            <input v-model="memberForm.name" placeholder="例: 太郎" :style="inputStyle">
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              続柄
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button
                v-for="rel in REL_OPTIONS"
                :key="rel.value"
                :style="{
                  padding: '7px 14px',
                  borderRadius: '20px',
                  border: '1.5px solid',
                  borderColor: memberForm.rel === rel.value
                    ? '#EA580C' : 'rgba(234,88,12,.2)',
                  background: memberForm.rel === rel.value
                    ? '#FFF3E0' : 'white',
                  color: memberForm.rel === rel.value ? '#EA580C' : '#78716C',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }"
                type="button"
                @click="memberForm.rel = rel.value"
              >
                {{ rel.label }}
              </button>
            </div>
          </div>

          <div style="margin-bottom:24px">
            <div style="font-size:12px;color:#78716C;font-weight:600;margin-bottom:6px">
              生年月日（任意）
            </div>
            <input v-model="memberForm.birth" type="date" :style="inputStyle">
          </div>

          <button
            :disabled="!memberForm.name.trim()"
            :style="{
              width: '100%',
              padding: '14px 0',
              borderRadius: '14px',
              border: 'none',
              background: memberForm.name.trim()
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : '#E7E5E4',
              color: memberForm.name.trim() ? 'white' : '#A8A29E',
              fontSize: '15px',
              fontWeight: '700',
              cursor: memberForm.name.trim() ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
            }"
            type="button"
            @click="handleAddMember"
          >
            追加する
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
