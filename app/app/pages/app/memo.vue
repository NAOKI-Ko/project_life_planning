<script setup lang="ts">
import AppPageHeader from '~/components/common/AppPageHeader.vue'
import { useMemosStore } from '~/stores/memos'
import { useUiStore } from '~/stores/ui'
import { fromDateStr, todayStr, toDateStr } from '~/utils/date'
import { resizeImage } from '~/utils/image'
import type { Memo } from '~/types'

definePageMeta({ layout: 'app' })
interface CalendarDay { day: number, date: string, hasMemo: boolean }

const memosStore = useMemosStore()
const ui = useUiStore()
onMounted(() => memosStore.load())

const draftContent = ref('')
const draftTags = ref<string[]>([])
const tagInput = ref('')
const draftImage = ref<string | null>(null)
const imageHistory = ref<string[]>([])
const expanded = ref(false)
const posting = ref(false)

function parseTags(value: string): string[] {
  return value.split(/[,、，　]+/).map(tag => tag.trim().replace(/^#/, '')).filter(Boolean)
}
function commitTags() {
  for (const tag of parseTags(tagInput.value)) if (!draftTags.value.includes(tag)) draftTags.value.push(tag)
  tagInput.value = ''
}

async function readImage(event: Event): Promise<string | null> {
  const input = event.target instanceof HTMLInputElement ? event.target : null
  const file = input?.files?.[0]
  if (!file) return null
  try {
    const image = await resizeImage(file)
    imageHistory.value = [image, ...imageHistory.value.filter(item => item !== image)].slice(0, 12)
    return image
  } catch {
    ui.showToast('⚠️ 画像の読み込みに失敗しました')
    return null
  } finally {
    if (input) input.value = ''
  }
}
async function selectDraftImage(event: Event) { const image = await readImage(event); if (image) draftImage.value = image }

async function postMemo() {
  if (!draftContent.value.trim()) return
  commitTags()
  posting.value = true
  try {
    await memosStore.addMemo(draftContent.value.trim(), draftTags.value, draftImage.value)
    draftContent.value = ''
    draftTags.value = []
    tagInput.value = ''
    draftImage.value = null
    expanded.value = false
    ui.showToast('📝 メモを投稿しました')
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      draftImage.value = null
      ui.showToast('⚠️ 容量不足です。画像なしで再投稿してください')
    } else ui.showToast('⚠️ 投稿に失敗しました')
  } finally { posting.value = false }
}

const editing = ref<Memo | null>(null)
const editContent = ref('')
const editTags = ref<string[]>([])
const editTagInput = ref('')
const editImage = ref<string | null>(null)
function openEdit(memo: Memo) {
  editing.value = memo
  editContent.value = memo.content
  editTags.value = [...memo.tags]
  editTagInput.value = memo.tags.join(', ')
  editImage.value = memo.image ?? null
}
async function selectEditImage(event: Event) { const image = await readImage(event); if (image) editImage.value = image }
async function saveEdit() {
  if (!editing.value || !editContent.value.trim()) return
  editTags.value = parseTags(editTagInput.value)
  await memosStore.updateMemo(editing.value.id, { content: editContent.value.trim(), tags: editTags.value, image: editImage.value })
  editing.value = null
  ui.showToast('✏️ メモを更新しました')
}
async function removeMemo() {
  if (!editing.value) return
  const confirmed = await ui.confirmModal({ title: 'メモを削除しますか？', message: 'この操作は取り消せません。' })
  if (!confirmed) return
  await memosStore.removeMemo(editing.value.id)
  editing.value = null
}

function memoDate(date: string): string {
  if (date === todayStr()) return '今日'
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (date === toDateStr(yesterday)) return '昨日'
  const parsed = fromDateStr(date)
  return `${parsed.getMonth() + 1}月${parsed.getDate()}日`
}

const searchOpen = ref(false)
const calendarDate = ref(new Date())
const calendarYear = computed(() => calendarDate.value.getFullYear())
const calendarMonth = computed(() => calendarDate.value.getMonth())
const calendarDays = computed<Array<CalendarDay | null>>(() => {
  const first = new Date(calendarYear.value, calendarMonth.value, 1).getDay()
  const count = new Date(calendarYear.value, calendarMonth.value + 1, 0).getDate()
  return [
    ...Array.from({ length: first }, () => null),
    ...Array.from({ length: count }, (_, index) => {
      const day = index + 1
      const date = toDateStr(new Date(calendarYear.value, calendarMonth.value, day))
      return { day, date, hasMemo: memosStore.memoDateSet.has(date) }
    }),
  ]
})
function moveMonth(offset: number) {
  const next = new Date(calendarDate.value)
  next.setMonth(next.getMonth() + offset)
  calendarDate.value = next
}
</script>

<template>
  <div class="page">
    <AppPageHeader title="メモ">
      <template #right>
        <button class="search-button" :class="{ active: memosStore.hasFilter }" type="button" aria-label="検索・絞り込み" @click="searchOpen = true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" :stroke="memosStore.hasFilter ? 'white' : '#EA580C'" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
        </button>
      </template>
    </AppPageHeader>

    <div class="scroll">
      <div class="composer">
        <textarea v-model="draftContent" :rows="expanded || draftContent ? 3 : 1" placeholder="今、何を考えてる？" @focus="expanded = true" />
        <template v-if="expanded || draftContent || draftImage">
          <div v-if="draftImage" class="image-preview"><img :src="draftImage"><button type="button" @click="draftImage = null">×</button></div>
          <div v-if="draftTags.length" class="draft-tags"><span v-for="tag in draftTags" :key="tag" @click="draftTags = draftTags.filter(item => item !== tag)">#{{ tag }} ×</span></div>
          <div class="composer-actions">
            <label class="image-picker">▧<input type="file" accept="image/*" @change="selectDraftImage"></label>
            <input v-model="tagInput" placeholder="#タグ（カンマ区切り）" @blur="commitTags" @keydown.enter.prevent="commitTags">
            <button type="button" :disabled="!draftContent.trim() || posting" @click="postMemo">投稿</button>
          </div>
          <div v-if="imageHistory.length" class="history"><img v-for="(image, index) in imageHistory" :key="index" :src="image" :class="{ active: draftImage === image }" @click="draftImage = image"></div>
        </template>
      </div>

      <div v-if="memosStore.hasFilter" class="active-filters">
        <span>フィルター中：</span><b v-if="memosStore.searchQuery">「{{ memosStore.searchQuery }}」</b><b v-if="memosStore.activeTag">#{{ memosStore.activeTag }}</b><b v-if="memosStore.dateFilter">{{ memosStore.dateFilter }}</b><button type="button" @click="memosStore.clearFilter()">解除</button>
      </div>

      <div v-if="!memosStore.filteredMemos.length" class="empty">記録がありません</div>
      <article v-for="memo in memosStore.filteredMemos" :key="memo.id" class="memo" :class="{ image: memo.image }" @click="openEdit(memo)">
        <img v-if="memo.image" :src="memo.image" class="memo-image">
        <div :class="{ 'memo-body-image': memo.image }">
          <div class="memo-time" :class="{ today: memo.date === todayStr() }">{{ memoDate(memo.date) }} {{ memo.time }}</div>
          <div class="memo-content">{{ memo.content }}</div>
          <div v-if="memo.tags.length" class="memo-tags"><span v-for="tag in memo.tags" :key="tag">#{{ tag }}</span></div>
        </div>
      </article>
    </div>

    <Teleport to="body">
      <Transition name="slide">
        <div v-if="searchOpen" class="search-overlay" @click.self="searchOpen = false">
          <aside class="search-panel">
            <div class="search-head"><button type="button" @click="searchOpen = false">›</button><strong>検索・絞り込み</strong></div>
            <div class="search-scroll">
              <div class="keyword">⌕<input v-model="memosStore.searchQuery" autofocus placeholder="キーワードで検索..."></div>
              <template v-if="memosStore.allTags.length">
                <div class="filter-label">タグで絞り込み</div>
                <div class="tag-filters"><button :class="{ active: !memosStore.activeTag }" type="button" @click="memosStore.activeTag = null">すべて</button><button v-for="tag in memosStore.allTags" :key="tag" :class="{ active: memosStore.activeTag === tag }" type="button" @click="memosStore.activeTag = memosStore.activeTag === tag ? null : tag">#{{ tag }}</button></div>
              </template>
              <div class="filter-label">日付で絞り込み</div>
              <div class="calendar">
                <div class="cal-head"><button type="button" @click="moveMonth(-1)">◀</button><strong>{{ calendarYear }}年{{ calendarMonth + 1 }}月</strong><button type="button" @click="moveMonth(1)">▶</button></div>
                <div class="cal-grid weekdays"><span v-for="day in ['日','月','火','水','木','金','土']" :key="day">{{ day }}</span></div>
                <div class="cal-grid"><button v-for="(day, index) in calendarDays" :key="index" :disabled="!day" :class="{ selected: day && memosStore.dateFilter === day.date, has: day?.hasMemo, today: day?.date === todayStr() }" type="button" @click="day && (memosStore.dateFilter = memosStore.dateFilter === day.date ? null : day.date)">{{ day?.day ?? '' }}</button></div>
                <div class="cal-legend"><span><i class="has" />投稿あり</span><span><i />投稿なし</span></div>
              </div>
              <button class="reset" type="button" @click="memosStore.clearFilter()">すべての絞り込みを解除</button>
            </div>
          </aside>
        </div>
      </Transition>

      <div v-if="editing" class="edit-overlay" @click.self="editing = null">
        <div class="edit-sheet">
          <div class="handle" /><div class="edit-title">メモを編集</div>
          <textarea v-model="editContent" autofocus rows="5" placeholder="ここに書いてみよう…" />
          <label class="field-label">画像</label>
          <div v-if="editImage" class="image-preview edit-image"><img :src="editImage"><button type="button" @click="editImage = null">×</button></div>
          <label v-else class="edit-image-picker">▧<span>画像を追加</span><input type="file" accept="image/*" @change="selectEditImage"></label>
          <div v-if="imageHistory.length" class="history edit-history"><img v-for="(image, index) in imageHistory" :key="index" :src="image" :class="{ active: editImage === image }" @click="editImage = image"></div>
          <label class="field-label">タグ（カンマ区切り）</label><input v-model="editTagInput" class="edit-tag-input" placeholder="例：仕事, アイデア">
          <div class="edit-actions"><button type="button" class="delete" @click="removeMemo">削除</button><button type="button" class="cancel" @click="editing = null">キャンセル</button><button type="button" class="save" :disabled="!editContent.trim()" @click="saveEdit">保存する</button></div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.page{display:flex;flex-direction:column;height:100%;background:#FFF8F0;overflow:hidden}.search-button{width:32px;height:32px;border-radius:11px;border:none;background:#FFE4C4;cursor:pointer;display:flex;align-items:center;justify-content:center}.search-button.active{background:linear-gradient(135deg,#F97316,#EAB308)}.scroll{flex:1;overflow-y:auto;padding:10px 14px 30px}.composer{background:white;border-radius:18px;padding:13px 14px;margin-bottom:14px;box-shadow:0 2px 14px rgba(28,25,23,.07)}.composer textarea{width:100%;border:none;outline:none;font-size:13px;resize:none;font-family:inherit;color:#1C1917;line-height:1.6;box-sizing:border-box}.image-preview{position:relative;margin-top:8px}.image-preview img{width:100%;height:130px;object-fit:cover;border-radius:12px;display:block}.image-preview button{position:absolute;top:7px;right:7px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.55);border:none;color:white;font-size:13px;cursor:pointer}.draft-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.draft-tags span{padding:3px 10px;border-radius:12px;font-size:10px;background:#FFE4C4;color:#EA580C;font-weight:600;cursor:pointer}.composer-actions{display:flex;align-items:center;gap:8px;margin-top:10px}.image-picker{width:32px;height:32px;border-radius:10px;background:#F5F5F4;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#A8A29E}.image-picker input,.edit-image-picker input{display:none}.composer-actions>input{flex:1;border:none;background:#F5F5F4;border-radius:10px;padding:8px 11px;font-size:11px;font-family:inherit;color:#1C1917;min-width:0}.composer-actions>button{padding:8px 18px;border-radius:20px;border:none;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}.composer-actions>button:disabled{background:rgba(91,95,239,.12);color:rgba(91,95,239,.4)}.history{display:flex;gap:6px;overflow-x:auto;margin-top:9px;padding-bottom:2px}.history img{width:38px;height:38px;object-fit:cover;border-radius:8px;border:2px solid #E7E5E4;cursor:pointer;flex-shrink:0}.history img.active{border-color:#EA580C}.active-filters{display:flex;align-items:center;gap:7px;margin-bottom:10px;flex-wrap:wrap}.active-filters span{font-size:10px;color:#A8A29E}.active-filters b{font-size:10px;padding:2px 9px;background:#FFE4C4;color:#EA580C;border-radius:10px}.active-filters button{font-size:10px;color:#A8A29E;background:none;border:none;cursor:pointer;text-decoration:underline}.empty{text-align:center;padding:40px 0;font-size:13px;color:#A8A29E}.memo{background:white;border-left:4px solid #7C2D12;box-shadow:0 2px 14px rgba(28,25,23,.07);border-radius:18px;padding:14px 15px 14px 12px;margin-bottom:10px;cursor:pointer;overflow:hidden}.memo.image{padding:0 0 15px}.memo-image{width:100%;height:150px;object-fit:cover;display:block;margin-bottom:11px}.memo-body-image{padding:0 15px}.memo-time{font-size:11px;color:#A8A29E;margin-bottom:7px}.memo-time.today{color:#7C2D12;font-weight:700}.memo-content{font-size:13px;color:#44403C;line-height:1.65;white-space:pre-wrap;word-break:break-word}.memo-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}.memo-tags span{font-size:11px;color:#7C2D12;font-weight:700}.search-overlay{position:fixed;inset:0;background:rgba(30,27,58,.35);z-index:250;display:flex;justify-content:flex-end}.search-panel{width:86%;max-width:340px;height:100%;background:#FFFBF5;box-shadow:-6px 0 24px rgba(28,25,23,.18);display:flex;flex-direction:column}.search-head{height:54px;padding:0 16px;display:flex;align-items:center;gap:10px;background:white;box-shadow:0 2px 8px rgba(28,25,23,.05)}.search-head button{background:none;border:none;color:#EA580C;font-size:25px}.search-head strong{font-size:15px;color:#1C1917}.search-scroll{flex:1;overflow-y:auto;padding:14px 14px 30px}.keyword{display:flex;align-items:center;gap:8px;margin-bottom:14px;background:white;border-radius:14px;padding:9px 14px;box-shadow:0 2px 14px rgba(28,25,23,.07);color:#A8A29E}.keyword input{flex:1;background:transparent;border:none;outline:none;font-size:12px;color:#1C1917}.filter-label{font-size:11px;font-weight:700;color:#A8A29E;margin-bottom:7px}.tag-filters{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:14px}.tag-filters button{padding:4px 12px;border-radius:14px;font-size:11px;border:none;background:white;color:#EA580C;cursor:pointer}.tag-filters button.active{background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.calendar{background:white;border-radius:16px;padding:12px 12px 8px;margin-bottom:12px;box-shadow:0 2px 14px rgba(28,25,23,.07)}.cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.cal-head button{background:#FFE4C4;border:none;border-radius:9px;width:26px;height:26px;color:#EA580C;font-weight:700}.cal-head strong{font-size:12px}.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.weekdays span{text-align:center;font-size:9px;color:#A8A29E;font-weight:600}.cal-grid button{aspect-ratio:1;border:none;border-radius:9px;background:#F5F5F4;color:#A8A29E;font-size:11px}.cal-grid button.has{background:#FFE4C4;color:#EA580C;font-weight:700}.cal-grid button.today{outline:1.5px solid #EA580C}.cal-grid button.selected{background:linear-gradient(135deg,#F97316,#EAB308);color:white;outline:none}.cal-grid button:disabled{background:transparent}.cal-legend{display:flex;gap:10px;margin-top:8px;font-size:9px;color:#A8A29E}.cal-legend span{display:flex;align-items:center;gap:4px}.cal-legend i{width:9px;height:9px;border-radius:3px;background:#F5F5F4}.cal-legend i.has{background:#FFE4C4}.reset{width:100%;padding:10px 0;background:white;border:none;border-radius:13px;font-size:12px;color:#78716C;font-weight:600}.slide-enter-active,.slide-leave-active{transition:opacity .25s}.slide-enter-from,.slide-leave-to{opacity:0}.edit-overlay{position:fixed;inset:0;background:rgba(30,27,58,.4);z-index:250;display:flex;align-items:flex-end;justify-content:center}.edit-sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-width:430px;max-height:85svh;overflow-y:auto;padding:16px 18px 30px}.handle{width:36px;height:4px;border-radius:2px;background:rgba(234,88,12,.28);margin:0 auto 16px}.edit-title{font-size:14px;font-weight:700;color:#1C1917;margin-bottom:14px}.edit-sheet>textarea{width:100%;border:none;outline:none;font-size:14px;resize:none;font-family:inherit;color:#1C1917;line-height:1.6;margin-bottom:10px}.field-label{font-size:11px;font-weight:600;color:#A8A29E;display:block;margin:10px 0 6px}.edit-image{margin-bottom:8px}.edit-image img{height:150px}.edit-image-picker{display:flex;flex-direction:column;align-items:center;justify-content:center;height:92px;border-radius:12px;background:#F5F5F4;border:2px dashed #D6D3D1;cursor:pointer;color:#A8A29E}.edit-image-picker span{font-size:11px;margin-top:6px;font-weight:600}.edit-history img{width:48px;height:48px}.edit-tag-input{width:100%;padding:9px 12px;border:none;background:#FFF3E0;border-radius:11px;font-size:12px;font-family:inherit;box-sizing:border-box}.edit-actions{display:flex;gap:8px;margin-top:14px}.edit-actions button{padding:11px 16px;border:none;border-radius:13px;font-size:13px;cursor:pointer;font-family:inherit}.delete{background:#FECACA;color:#DC2626;font-weight:600}.cancel{background:rgba(91,95,239,.08);color:#78716C}.save{flex:1;background:linear-gradient(135deg,#F97316,#EAB308);color:white;font-weight:700}.save:disabled{background:rgba(91,95,239,.1);color:rgba(91,95,239,.4)}
</style>
