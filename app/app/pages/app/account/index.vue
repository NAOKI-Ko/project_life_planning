<script setup lang="ts">
import AppPageHeader from '~/components/common/AppPageHeader.vue'
import { C, GRAD } from '~/constants/theme'
import { useAuthStore } from '~/stores/auth'
import { useGoalsStore } from '~/stores/goals'
import { useProfileStore } from '~/stores/profile'
import { useTasksStore } from '~/stores/tasks'
import { useUiStore } from '~/stores/ui'
import type { Member, Relation } from '~/types'
import { calcAge } from '~/utils/lifespan'

definePageMeta({ layout: 'app' })

type Page = null | 'profile' | 'contact' | 'privacy' | 'terms'

interface StatItem {
  pct: number
  label: string
  color: string
}

interface LegalSection {
  number: string
  title: string
  body: string
}

const { $repo } = useNuxtApp()
const auth = useAuthStore()
const profileStore = useProfileStore()
const tasksStore = useTasksStore()
const goalsStore = useGoalsStore()
const ui = useUiStore()

const page = ref<Page>(null)
const showMemberForm = ref(false)
const contactSent = ref(false)
const reminderTime = ref('08:00')

const profileForm = reactive({
  birthDate: '',
  targetAge: 90,
  healthAge: 75,
})

const memberForm = reactive({
  name: '',
  birth: '',
  rel: 'partner' as Relation,
})

const contactForm = reactive({
  category: '使い方について',
  name: '',
  email: '',
  message: '',
})

const displayName = computed(() => profileStore.selfMember?.name || '佐藤 太郎')
const avatarLetter = computed(() => displayName.value.slice(0, 1) || '佐')
const accountEmail = computed(() => {
  const email = auth.userId?.replace(/^local-/, '')
  return email?.includes('@') ? email : 'taro.sato@example.com'
})

const stats = computed(() => {
  const tasks = tasksStore.tasks
  const routines = tasks.filter(task => task.routine)
  const goalRate = goalsStore.goalsWithProg.length
    ? Math.round(goalsStore.goalsWithProg.reduce((sum, goal) => sum + goal.calcedProg, 0) / goalsStore.goalsWithProg.length)
    : 0
  const taskRate = tasks.length
    ? Math.round(tasks.filter(task => task.done).length / tasks.length * 100)
    : 0
  const routineRate = routines.length
    ? Math.round(routines.filter(task => task.done).length / routines.length * 100)
    : 0
  return { goalRate, taskRate, routineRate }
})

const statItems = computed<StatItem[]>(() => [
  { pct: stats.value.goalRate, label: '目標達成率', color: C.p },
  { pct: stats.value.taskRate, label: 'タスク完了率', color: C.g },
  { pct: stats.value.routineRate, label: 'ルーティン継続率', color: C.s },
])

const contactValid = computed(() => (
  contactForm.name.trim().length > 0
  && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email.trim())
  && contactForm.message.trim().length > 0
))

const CONTACT_CATEGORIES = ['使い方について', '不具合の報告', '機能のご要望', 'その他'] as const

const REL_OPTIONS: Array<{ value: Relation, label: string }> = [
  { value: 'partner', label: 'パートナー' },
  { value: 'child', label: 'お子さん' },
  { value: 'parent', label: '親' },
  { value: 'sibling', label: '兄弟姉妹' },
  { value: 'other', label: 'その他' },
]

const PRIVACY_SECTIONS: LegalSection[] = [
  { number: '1', title: '取得する情報', body: '当社は、本サービスの提供にあたり、氏名、メールアドレス、その他利用者が入力した情報を取得します。' },
  { number: '2', title: '利用目的', body: '取得した情報は、本サービスの提供・維持・改善、利用者からのお問い合わせへの対応、利用規約に違反する行為への対応のために利用します。' },
  { number: '3', title: '第三者提供', body: '当社は、法令に基づく場合を除き、あらかじめ利用者の同意を得ることなく、第三者に個人情報を提供することはありません。' },
  { number: '4', title: '安全管理', body: '当社は、取得した個人情報の漏えい、滅失またはき損の防止その他の安全管理のために必要かつ適切な措置を講じます。' },
  { number: '5', title: '開示・訂正・削除', body: '利用者は、当社が保有する自己の個人情報について、開示、訂正、利用停止、削除を求めることができます。お問い合わせ窓口よりご連絡ください。' },
  { number: '6', title: '本ポリシーの変更', body: '当社は、必要に応じて本ポリシーを変更することがあります。変更後の内容は、本サービス上に掲示した時点から効力を生じるものとします。' },
  { number: '7', title: 'お問い合わせ窓口', body: '本ポリシーに関するお問い合わせは、アカウント画面内の「運営へのお問い合わせ」よりご連絡ください。' },
]

const TERMS_SECTIONS: LegalSection[] = [
  { number: '1', title: '適用', body: '本規約は、利用者と当社との間の本サービスの利用に関わる一切の関係に適用されます。' },
  { number: '2', title: '利用登録', body: '利用希望者は、当社の定める方法により利用登録を申請し、当社がこれを承認することによって利用登録が完了します。' },
  { number: '3', title: '禁止事項', body: '利用者は、本サービスの利用にあたり、法令または公序良俗に違反する行為、当社または第三者の権利を侵害する行為、本サービスの運営を妨害する行為を行ってはなりません。' },
  { number: '4', title: '本サービスの提供の停止等', body: '当社は、システムの保守・点検、その他やむを得ない事由がある場合、利用者への事前の通知なく本サービスの全部または一部の提供を停止できるものとします。' },
  { number: '5', title: '保証の否認・免責事項', body: '当社は、本サービスに事実上または法律上の瑕疵がないことを明示的にも黙示的にも保証しません。当社は、本サービスに関して利用者に生じた損害について、当社の故意または重大な過失による場合を除き、責任を負いません。' },
  { number: '6', title: '利用者情報の取扱い', body: '当社による利用者情報の取扱いについては、別途プライバシーポリシーの定めによるものとします。' },
  { number: '7', title: '規約の変更', body: '当社は、必要と判断した場合、利用者に通知することなく本規約を変更できるものとします。変更後の規約は、本サービス上に表示した時点より効力を生じます。' },
  { number: '8', title: '準拠法・管轄', body: '本規約の解釈にあたっては、日本法を準拠法とします。本サービスに関して紛争が生じた場合には、当社所在地を管轄する裁判所を専属的合意管轄とします。' },
]

onMounted(async () => {
  await Promise.all([profileStore.load(), tasksStore.load(), goalsStore.load()])
  reminderTime.value = profileStore.profile.reminderTime
  if (ui.accDeepLink === 'profile') {
    openProfile()
    ui.clearAccDeepLink()
  }
})

watch(() => ui.accDeepLink, (link) => {
  if (link === 'profile') {
    openProfile()
    ui.clearAccDeepLink()
  }
})

watch(() => profileForm.targetAge, (targetAge) => {
  if (profileForm.healthAge > targetAge) profileForm.healthAge = targetAge
})

function openProfile() {
  profileForm.birthDate = profileStore.profile.birthDate
  profileForm.targetAge = profileStore.profile.targetAge
  profileForm.healthAge = profileStore.profile.healthAge
  page.value = 'profile'
}

function closeSubpage() {
  page.value = null
  contactSent.value = false
}

async function saveProfile() {
  await profileStore.updateProfile({
    birthDate: profileForm.birthDate,
    targetAge: profileForm.targetAge,
    healthAge: profileForm.healthAge,
  })
  ui.showToast('✅ プロフィールを保存しました')
  page.value = null
}

async function addMember() {
  if (!memberForm.name.trim() || !memberForm.birth) return
  await profileStore.addMember({
    name: memberForm.name.trim(),
    birth: memberForm.birth,
    rel: memberForm.rel,
  })
  memberForm.name = ''
  memberForm.birth = ''
  memberForm.rel = 'partner'
  showMemberForm.value = false
  ui.showToast('👤 メンバーを追加しました')
}

async function removeMember(member: Member) {
  const confirmed = await ui.confirmModal({
    title: '家族を削除しますか？',
    message: `${member.name}さんを家族構成から削除します。`,
    confirmLabel: '削除',
    icon: '👤',
  })
  if (!confirmed) return
  await profileStore.removeMember(member.id)
  ui.showToast('🗑️ メンバーを削除しました')
}

async function toggleNotification() {
  await profileStore.updateProfile({ remindersEnabled: !profileStore.profile.remindersEnabled })
}

async function saveReminderTime() {
  await profileStore.updateProfile({ reminderTime: reminderTime.value })
  ui.showToast('🕐 通知時間を変更しました')
}

function resetContact() {
  contactSent.value = false
  contactForm.category = '使い方について'
  contactForm.name = ''
  contactForm.email = ''
  contactForm.message = ''
}

function submitContact() {
  if (!contactValid.value) return
  contactSent.value = true
}

function returnFromContact() {
  resetContact()
  page.value = null
}

async function logout() {
  const confirmed = await ui.confirmModal({
    title: 'ログアウトしますか？',
    message: 'この端末のセッションを終了します。',
    confirmLabel: 'ログアウト',
    icon: '🚪',
    danger: false,
  })
  if (!confirmed) return
  await auth.logout()
  await navigateTo('/login')
}

async function deleteAccount() {
  const first = await ui.confirmModal({
    title: 'アカウントを削除しますか？',
    message: 'すべての目標・タスク・メモ・ライフプランが削除されます。',
    confirmLabel: '削除へ進む',
    icon: '⚠️',
  })
  if (!first) return
  const final = await ui.confirmModal({
    title: '本当に削除しますか？',
    message: 'この操作は取り消せません。',
    confirmLabel: '完全に削除',
    icon: '🗑️',
  })
  if (!final) return
  await $repo.reset()
  await auth.logout()
  await navigateTo('/login')
}

function ringDasharray(pct: number): string {
  const circumference = 2 * Math.PI * 25
  return `${circumference * pct / 100} ${circumference}`
}

function memberEmoji(relation: Relation): string {
  if (relation === 'self') return '🧑'
  if (relation === 'partner') return '💑'
  if (relation === 'child') return '👶'
  if (relation === 'parent') return '👴'
  if (relation === 'sibling') return '🧑‍🤝‍🧑'
  return '👤'
}

function pageTitle(current: Exclude<Page, null>): string {
  if (current === 'profile') return 'ユーザープロフィール設定'
  if (current === 'contact') return 'お問い合わせ'
  if (current === 'privacy') return 'プライバシーポリシー'
  return '利用規約'
}
</script>

<template>
  <div class="account-page">
    <AppPageHeader
      :title="page ? pageTitle(page) : 'アカウント'"
      :back="page !== null"
      @back="closeSubpage"
    />

    <div v-if="!page" class="main-scroll">
      <section class="hero">
        <div class="hero-blob hero-blob-one" />
        <div class="hero-blob hero-blob-two" />
        <div class="hero-content">
          <div class="avatar">{{ avatarLetter }}</div>
          <div class="hero-name">{{ displayName }}</div>
          <div class="hero-email">{{ accountEmail }}</div>
        </div>
      </section>

      <section class="stat-card">
        <div v-for="item in statItems" :key="item.label" class="stat-item">
          <svg width="64" height="64" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="25" fill="none" stroke="rgba(234,88,12,.1)" stroke-width="6" />
            <circle
              cx="32" cy="32" r="25" fill="none" :stroke="item.color" stroke-width="6"
              stroke-linecap="round" :stroke-dasharray="ringDasharray(item.pct)"
              transform="rotate(-90 32 32)"
            />
            <text x="32" y="35" text-anchor="middle" font-size="12" font-weight="700" :fill="item.color">
              {{ item.pct }}%
            </text>
          </svg>
          <span>{{ item.label }}</span>
        </div>
      </section>

      <div class="section-label">プロフィール</div>
      <button class="account-row" type="button" @click="openProfile">
        <span class="row-icon purple">👤</span><span class="row-label">ユーザープロフィール設定</span><span class="arrow">›</span>
      </button>
      <button class="account-row" type="button" @click="ui.showToast('✉️ メールアドレス変更は準備中です')">
        <span class="row-icon green">✉️</span><span class="row-label">メールアドレスの変更</span><span class="arrow">›</span>
      </button>

      <div class="section-label">通知設定</div>
      <div class="account-row">
        <span class="row-icon yellow">🔔</span><span class="row-label">プッシュ通知</span>
        <button
          class="toggle" :class="{ on: profileStore.profile.remindersEnabled }" type="button"
          :aria-pressed="profileStore.profile.remindersEnabled" @click="toggleNotification"
        ><span /></button>
      </div>
      <div class="account-row">
        <span class="row-icon yellow">🕐</span><span class="row-label">通知時間</span>
        <input v-model="reminderTime" class="time-input" type="time" @change="saveReminderTime">
      </div>

      <div class="section-label">サポート</div>
      <button class="account-row" type="button" @click="page = 'contact'">
        <span class="row-icon green">💬</span><span class="row-label">運営へのお問い合わせ</span><span class="arrow">›</span>
      </button>
      <button class="account-row" type="button" @click="page = 'privacy'">
        <span class="row-icon purple">📄</span><span class="row-label">プライバシーポリシー</span><span class="arrow">›</span>
      </button>
      <button class="account-row" type="button" @click="page = 'terms'">
        <span class="row-icon purple">📋</span><span class="row-label">利用規約</span><span class="arrow">›</span>
      </button>
      <div class="account-row version-row">
        <span class="row-icon purple">ℹ️</span><span>バージョン 1.0.0</span>
      </div>

      <div class="section-label">アカウント操作</div>
      <button class="account-row" type="button" @click="logout">
        <span class="row-icon yellow">🚪</span><span class="row-label">ログアウト</span><span class="arrow">›</span>
      </button>
      <button class="account-row danger" type="button" @click="deleteAccount">
        <span class="row-icon red">🗑️</span><span class="row-label">アカウントの削除</span><span class="arrow">›</span>
      </button>
    </div>

    <div v-else-if="page === 'profile'" class="sub-scroll profile-scroll">
      <div class="profile-heading">
        <div class="profile-avatar">{{ avatarLetter }}</div>
        <div>{{ displayName }}</div>
      </div>

      <label class="field-label" for="birth-date">生年月日</label>
      <input id="birth-date" v-model="profileForm.birthDate" class="soft-input" type="date">

      <label class="field-label range-label" for="target-age">目標寿命 — 何歳まで生きたいですか？</label>
      <div class="range-row">
        <input id="target-age" v-model.number="profileForm.targetAge" type="range" min="50" max="120">
        <strong class="primary-value">{{ profileForm.targetAge }}歳</strong>
      </div>

      <label class="field-label range-label" for="health-age">健康寿命の目標 — 何歳まで健康でいたいですか？</label>
      <div class="range-row health-range">
        <input id="health-age" v-model.number="profileForm.healthAge" type="range" min="40" :max="profileForm.targetAge">
        <strong class="health-value">{{ profileForm.healthAge }}歳</strong>
      </div>

      <div class="profile-note">
        ここで設定した内容は、ライフプランの「人生の残り時間」に反映されます。あくまで目標・参考値であり、実際の寿命を保証するものではありません。
      </div>

      <div class="family-heading">
        <span>👨‍👩‍👧 家族構成</span>
        <button type="button" aria-label="家族を追加" @click="showMemberForm = !showMemberForm">＋</button>
      </div>
      <div class="member-list">
        <div v-for="member in profileStore.members" :key="member.id" class="member-card">
          <div class="member-emoji" :class="{ self: member.rel === 'self' }">{{ memberEmoji(member.rel) }}</div>
          <strong>{{ member.name }}</strong>
          <span>{{ member.birth ? calcAge(member.birth) : 0 }}歳</span>
          <button v-if="member.rel !== 'self'" type="button" aria-label="削除" @click="removeMember(member)">×</button>
        </div>
      </div>
      <div v-if="showMemberForm" class="member-form">
        <input v-model="memberForm.name" class="compact-input full" placeholder="名前（パートナー・子どもなど）">
        <div class="form-pair">
          <select v-model="memberForm.rel" class="compact-input">
            <option v-for="option in REL_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
          <input v-model="memberForm.birth" class="compact-input" type="date">
        </div>
        <div class="form-pair">
          <button class="member-cancel" type="button" @click="showMemberForm = false">キャンセル</button>
          <button class="member-add" type="button" :disabled="!memberForm.name.trim() || !memberForm.birth" @click="addMember">追加</button>
        </div>
      </div>
      <button class="primary-button" type="button" @click="saveProfile">保存する</button>
    </div>

    <div v-else-if="page === 'contact'" class="sub-scroll contact-scroll">
      <template v-if="contactSent">
        <div class="sent-view">
          <div class="sent-icon">📨</div>
          <h2>送信しました</h2>
          <p>お問い合わせいただきありがとうございます。<br>内容を確認のうえ、担当者よりご連絡いたします。</p>
          <button class="primary-button" type="button" @click="returnFromContact">アカウントに戻る</button>
        </div>
      </template>
      <template v-else>
        <p class="contact-intro">ご質問・ご意見・不具合の報告など、お気軽にお問い合わせください。</p>
        <label class="field-label">お問い合わせ種別</label>
        <div class="category-list">
          <button
            v-for="category in CONTACT_CATEGORIES" :key="category" type="button"
            :class="{ active: contactForm.category === category }" @click="contactForm.category = category"
          >{{ category }}</button>
        </div>
        <label class="field-label" for="contact-name">お名前</label>
        <input id="contact-name" v-model="contactForm.name" class="soft-input" placeholder="山田 太郎">
        <label class="field-label" for="contact-email">メールアドレス</label>
        <input id="contact-email" v-model="contactForm.email" class="soft-input" type="email" placeholder="example@email.com">
        <label class="field-label" for="contact-message">お問い合わせ内容</label>
        <textarea id="contact-message" v-model="contactForm.message" class="soft-input contact-message" rows="6" placeholder="内容をご記入ください" />
        <button class="primary-button" type="button" :disabled="!contactValid" @click="submitContact">送信する</button>
      </template>
    </div>

    <div v-else class="sub-scroll legal-scroll">
      <div class="legal-date">最終更新日：2026年1月1日</div>
      <p v-if="page === 'privacy'" class="legal-intro">
        ASU（以下「当社」といいます）は、本サービスにおける利用者の個人情報の取扱いについて、以下のとおりプライバシーポリシー（以下「本ポリシー」といいます）を定めます。
      </p>
      <p v-else class="legal-intro">
        本利用規約（以下「本規約」といいます）は、ASU（以下「本サービス」といいます）の利用条件を定めるものです。利用者は、本サービスを利用することにより、本規約に同意したものとみなされます。
      </p>
      <section v-for="section in page === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS" :key="section.number" class="legal-section">
        <h2>第{{ section.number }}条（{{ section.title }}）</h2>
        <p>{{ section.body }}</p>
      </section>
      <div class="template-note">
        ※ これはひな形です。実際の運用に際しては、事業内容に応じて専門家にご確認のうえ内容を調整してください。
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-page{height:100%;display:flex;flex-direction:column;background:#FFF8F0;color:#1C1917}.main-scroll,.sub-scroll{flex:1;overflow-y:auto;min-height:0}.main-scroll{padding:0 14px 30px}.hero{margin:0 -14px 18px;padding:22px 14px 40px;background:linear-gradient(135deg,#F97316,#EAB308);border-radius:0 0 30px 30px;position:relative;overflow:hidden}.hero-blob{position:absolute;border-radius:50%;background:rgba(255,255,255,.1)}.hero-blob-one{width:190px;height:190px;right:-55px;top:-90px}.hero-blob-two{width:120px;height:120px;left:-45px;bottom:-75px}.hero-content{position:relative;z-index:1;text-align:center}.avatar,.profile-avatar{display:flex;align-items:center;justify-content:center;color:white;font-weight:700;background:rgba(255,255,255,.25)}.avatar{width:74px;height:74px;border-radius:50%;border:3px solid rgba(255,255,255,.6);font-size:28px;margin:0 auto 10px;backdrop-filter:blur(4px)}.hero-name{font-size:17px;font-weight:700;color:white}.hero-email{font-size:12px;color:rgba(255,255,255,.85);margin-top:2px}.stat-card{display:flex;justify-content:space-around;background:white;border-radius:18px;box-shadow:0 6px 22px rgba(28,25,23,.09);padding:16px 8px;margin-top:-38px;margin-bottom:16px;position:relative;z-index:2}.stat-item{display:flex;flex-direction:column;align-items:center;gap:4px}.stat-item span{font-size:9px;color:#78716C}.section-label{font-size:10px;font-weight:700;color:#A8A29E;text-transform:uppercase;letter-spacing:.06em;margin:16px 0 7px}.account-row{width:100%;display:flex;align-items:center;gap:11px;padding:12px 14px;background:white;border:none;box-shadow:0 2px 14px rgba(28,25,23,.07);border-radius:14px;margin-bottom:6px;cursor:pointer;font-family:inherit;text-align:left;color:#1C1917}.row-icon{width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0}.row-icon.purple{background:#FFE4C4}.row-icon.green{background:#BBF7D0}.row-icon.yellow{background:#FDE68A}.row-icon.red{background:#FECACA}.row-label{font-size:13px;font-weight:600;flex:1}.arrow{font-size:21px;line-height:1;color:#A8A29E;margin-left:auto}.version-row{cursor:default;font-size:13px;color:#A8A29E}.danger .row-label{color:#DC2626}.toggle{width:42px;height:24px;border:none;border-radius:20px;background:#D6D3D1;padding:2px;cursor:pointer;margin-left:auto;transition:.2s}.toggle span{display:block;width:20px;height:20px;border-radius:50%;background:white;box-shadow:0 1px 4px rgba(28,25,23,.2);transition:.2s}.toggle.on{background:#EA580C}.toggle.on span{transform:translateX(18px)}.time-input{font-size:12px;border:none;border-radius:9px;padding:5px 9px;color:#1C1917;background:#FFE4C4;font-family:inherit;margin-left:auto}.profile-scroll,.contact-scroll{padding:16px 16px 40px}.profile-heading{text-align:center;font-size:15px;font-weight:700;margin-bottom:20px}.profile-avatar{width:74px;height:74px;border-radius:50%;background:linear-gradient(135deg,#F97316,#EAB308);font-size:28px;margin:0 auto 10px;box-shadow:0 10px 26px rgba(234,88,12,.27)}.field-label{font-size:11px;font-weight:600;color:#A8A29E;display:block;margin-bottom:6px}.soft-input{width:100%;padding:11px 13px;border:none;background:#FFF3E0;border-radius:12px;font-size:13px;font-family:inherit;color:#1C1917;box-sizing:border-box;outline:none;margin-bottom:14px}.range-label{margin-top:16px}.range-row{display:flex;align-items:center;gap:10px;margin-bottom:16px}.range-row input{flex:1;accent-color:#EA580C}.range-row strong{min-width:48px;text-align:right;font-size:16px}.primary-value{color:#EA580C}.health-range input{accent-color:#15803D}.health-value{color:#15803D}.profile-note{font-size:11px;color:#A8A29E;margin:6px 0 20px;padding:10px 12px;background:#FFE4C4;border-radius:11px;line-height:1.6}.family-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:11px;font-weight:600;color:#A8A29E}.family-heading button{width:24px;height:24px;border-radius:50%;background:linear-gradient(135deg,#F97316,#EAB308);color:white;border:none;cursor:pointer;font-size:16px;line-height:1}.member-list{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:10px}.member-card{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 10px;background:#FFF3E0;border-radius:13px;position:relative;min-width:58px;box-sizing:border-box}.member-card strong{font-size:10px}.member-card>span{font-size:9px;color:#A8A29E}.member-card>button{position:absolute;top:2px;right:3px;background:none;border:none;color:#A8A29E;cursor:pointer}.member-emoji{width:34px;height:34px;border-radius:50%;background:white;display:flex;align-items:center;justify-content:center;font-size:15px}.member-emoji.self{background:linear-gradient(135deg,#F97316,#EAB308)}.member-form{padding:11px;background:#FFF3E0;border-radius:12px;display:flex;flex-direction:column;gap:7px;margin-bottom:14px}.compact-input{flex:1;min-width:0;padding:8px 10px;border:none;border-radius:9px;font-size:12px;font-family:inherit;color:#1C1917;background:white;box-sizing:border-box}.compact-input.full{width:100%}.form-pair{display:flex;gap:7px}.member-cancel,.member-add{flex:1;padding:8px 0;border:none;border-radius:9px;cursor:pointer;font-size:12px;font-family:inherit}.member-cancel{background:white;color:#78716C}.member-add{background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.member-add:disabled,.primary-button:disabled{background:rgba(234,88,12,.15);color:rgba(234,88,12,.4);cursor:default}.primary-button{width:100%;height:48px;border:none;border-radius:16px;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;box-shadow:0 5px 16px rgba(234,88,12,.22)}.contact-intro{font-size:12px;color:#78716C;line-height:1.7;margin:0 0 18px}.category-list{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.category-list button{padding:7px 13px;border-radius:20px;font-size:11px;cursor:pointer;font-family:inherit;border:none;background:#FFF3E0;color:#78716C}.category-list button.active{background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.contact-message{resize:none;line-height:1.6;margin-bottom:22px}.sent-view{text-align:center;padding:24px 8px}.sent-icon{font-size:48px;margin-bottom:16px}.sent-view h2{font-size:16px;margin:0 0 8px}.sent-view p{font-size:13px;color:#78716C;line-height:1.7;margin:0 0 24px}.legal-scroll{padding:18px 18px 40px}.legal-date{font-size:11px;color:#A8A29E;margin-bottom:18px}.legal-intro,.legal-section p{font-size:12px;color:#44403C;line-height:1.8}.legal-intro{margin:0 0 20px}.legal-section{margin-bottom:18px}.legal-section h2{font-size:13px;margin:0 0 6px}.legal-section p{margin:0}.template-note{margin-top:24px;padding:12px 14px;background:#FFE4C4;border-radius:12px;font-size:11px;color:#78716C;line-height:1.7}
</style>
