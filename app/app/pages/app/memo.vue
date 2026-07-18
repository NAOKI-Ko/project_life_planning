<script setup lang="ts">
import { useMemosStore } from '~/stores/memos'
import { useUiStore } from '~/stores/ui'
import { fromDateStr, todayStr, toDateStr } from '~/utils/date'
import { resizeImage } from '~/utils/image'
import type { Memo } from '~/types'

definePageMeta({ layout: 'app' })

interface MemoGroup {
  label: string
  memos: Memo[]
}

interface CalendarDay {
  d: number
  dateStr: string
  hasMemo: boolean
}

const memosStore = useMemosStore()
const ui = useUiStore()

onMounted(() => {
  memosStore.load()
})

const draftContent = ref('')
const draftTagList = ref<string[]>([])
const draftTagInput = ref('')
const draftImage = ref<string | null>(null)
const imageHistory = ref<string[]>([])
const isExpanded = ref(false)
const isPosting = ref(false)

async function handleImageSelect(e: Event) {
  const input = e.target instanceof HTMLInputElement ? e.target : null
  const file = input?.files?.[0]
  if (!file) return
  try {
    const resized = await resizeImage(file)
    draftImage.value = resized
    if (!imageHistory.value.includes(resized)) {
      imageHistory.value = [resized, ...imageHistory.value].slice(0, 12)
    }
  } catch {
    ui.showToast('⚠️ 画像の読み込みに失敗しました')
  } finally {
    if (input) input.value = ''
  }
}

function parseTags(input: string) {
  return input
    .split(/[,、，]/)
    .map(tag => tag.trim().replace(/^#/, ''))
    .filter(Boolean)
}

function commitTags() {
  const newTags = parseTags(draftTagInput.value)
  for (const tag of newTags) {
    if (!draftTagList.value.includes(tag)) {
      draftTagList.value.push(tag)
    }
  }
  draftTagInput.value = ''
}

function removeTag(tag: string) {
  draftTagList.value = draftTagList.value.filter(t => t !== tag)
}

async function handlePost() {
  if (!draftContent.value.trim()) return
  commitTags()
  isPosting.value = true
  try {
    await memosStore.addMemo(
      draftContent.value.trim(),
      draftTagList.value,
      draftImage.value,
    )
    draftContent.value = ''
    draftTagList.value = []
    draftTagInput.value = ''
    draftImage.value = null
    isExpanded.value = false
    ui.showToast('📝 メモを投稿しました')
  } catch (e: unknown) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') {
      ui.showToast('⚠️ 容量不足です。画像なしで再投稿してください')
      draftImage.value = null
    } else {
      ui.showToast('⚠️ 投稿に失敗しました')
    }
  } finally {
    isPosting.value = false
  }
}

const showSearch = ref(false)
const editingMemo = ref<Memo | null>(null)
const editContent = ref('')
const editTags = ref('')

function openEdit(memo: Memo) {
  editingMemo.value = memo
  editContent.value = memo.content
  editTags.value = memo.tags.join(', ')
}

async function handleUpdate() {
  if (!editingMemo.value) return
  await memosStore.updateMemo(editingMemo.value.id, {
    content: editContent.value.trim(),
    tags: parseTags(editTags.value),
  })
  editingMemo.value = null
  ui.showToast('✏️ メモを更新しました')
}

async function handleDelete() {
  if (!editingMemo.value) return
  if (!confirm('このメモを削除しますか？')) return
  await memosStore.removeMemo(editingMemo.value.id)
  editingMemo.value = null
  ui.showToast('🗑️ メモを削除しました')
}

const groupedMemos = computed<MemoGroup[]>(() => {
  const map = new Map<string, Memo[]>()
  for (const memo of memosStore.filteredMemos) {
    const items = map.get(memo.date) ?? []
    items.push(memo)
    map.set(memo.date, items)
  }

  return [...map.entries()].map(([date, memos]) => {
    return { label: formatMemoDate(date), memos }
  })
})

function formatMemoDate(dateStr: string): string {
  const d = fromDateStr(dateStr)
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const yStr = toDateStr(yesterday)
  if (dateStr === todayStr()) return '今日'
  if (dateStr === yStr) return '昨日'
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

const calYear = ref(new Date().getFullYear())
const calMonth = ref(new Date().getMonth())

const calDays = computed<Array<CalendarDay | null>>(() => {
  const firstDay = new Date(calYear.value, calMonth.value, 1).getDay()
  const daysInMonth = new Date(calYear.value, calMonth.value + 1, 0).getDate()
  const blanks: Array<CalendarDay | null> = Array.from({ length: firstDay }, () => null)
  const days: CalendarDay[] = Array.from({ length: daysInMonth }, (_, i) => {
    const d = i + 1
    const dateStr = `${calYear.value}-${String(calMonth.value + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    return { d, dateStr, hasMemo: memosStore.memoDateSet.has(dateStr) }
  })
  return [...blanks, ...days]
})

function prevMonth() {
  if (calMonth.value === 0) {
    calMonth.value = 11
    calYear.value--
  } else {
    calMonth.value--
  }
}

function nextMonth() {
  if (calMonth.value === 11) {
    calMonth.value = 0
    calYear.value++
  } else {
    calMonth.value++
  }
}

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
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%;background:#FFF8F0">
    <div
      style="display:flex;justify-content:flex-end;padding:8px 16px 0;flex-shrink:0"
    >
      <button
        :style="{
          background: memosStore.hasFilter
            ? 'linear-gradient(135deg,#F97316,#EAB308)'
            : 'none',
          border: 'none',
          fontSize: '20px',
          cursor: 'pointer',
          padding: '4px 8px',
          borderRadius: '8px',
        }"
        type="button"
        @click="showSearch = true"
      >
        🔍
      </button>
    </div>

    <div
      v-if="memosStore.hasFilter"
      style="display:flex;align-items:center;gap:7px;
        margin:6px 16px 10px;flex-wrap:wrap;flex-shrink:0"
    >
      <span style="font-size:10px;color:#A8A29E">フィルター中：</span>
      <span
        v-if="memosStore.searchQuery"
        style="font-size:10px;padding:2px 9px;background:#FFE4C4;
          color:#EA580C;border-radius:10px;font-weight:600"
      >
        「{{ memosStore.searchQuery }}」
      </span>
      <span
        v-if="memosStore.activeTag"
        style="font-size:10px;padding:2px 9px;background:#FFE4C4;
          color:#EA580C;border-radius:10px;font-weight:600"
      >
        #{{ memosStore.activeTag }}
      </span>
      <span
        v-if="memosStore.dateFilter"
        style="font-size:10px;padding:2px 9px;background:#FFE4C4;
          color:#EA580C;border-radius:10px;font-weight:600"
      >
        {{ memosStore.dateFilter }}
      </span>
      <button
        style="font-size:10px;color:#A8A29E;background:none;border:none;
          cursor:pointer;font-family:inherit;text-decoration:underline"
        type="button"
        @click="memosStore.clearFilter()"
      >
        解除
      </button>
    </div>

    <div
      style="margin:8px 16px 14px;background:white;border-radius:18px;
        padding:13px 14px;box-shadow:0 2px 14px rgba(28,25,23,.07);flex-shrink:0"
    >
      <textarea
        v-model="draftContent"
        :placeholder="isExpanded ? 'メモを入力...' : '今、何を考えてる？'"
        :rows="isExpanded || draftContent ? 3 : 1"
        style="width:100%;border:none;outline:none;font-size:13px;
          resize:none;font-family:inherit;color:#1C1917;
          line-height:1.6;box-sizing:border-box;background:transparent"
        @focus="isExpanded = true"
      />

      <template v-if="isExpanded || draftContent || draftImage">
        <div v-if="draftImage" style="position:relative;margin-top:8px">
          <img
            :src="draftImage"
            style="width:100%;height:130px;object-fit:cover;
              border-radius:12px;display:block"
          >
          <button
            style="position:absolute;top:7px;right:7px;width:24px;height:24px;
              border-radius:50%;background:rgba(0,0,0,.55);border:none;
              color:white;font-size:13px;cursor:pointer;
              display:flex;align-items:center;justify-content:center"
            type="button"
            @click="draftImage = null"
          >
            ×
          </button>
        </div>

        <div
          v-if="draftTagList.length > 0"
          style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px"
        >
          <span
            v-for="tag in draftTagList"
            :key="tag"
            style="padding:3px 10px;border-radius:12px;font-size:10px;
              background:#FFE4C4;color:#EA580C;font-weight:600;cursor:pointer"
            @click="removeTag(tag)"
          >
            #{{ tag }} ×
          </span>
        </div>

        <div style="display:flex;align-items:center;gap:8px;margin-top:10px">
          <label
            style="width:32px;height:32px;border-radius:10px;background:#F5F5F4;
              display:flex;align-items:center;justify-content:center;
              cursor:pointer;flex-shrink:0"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#A8A29E"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
            <input
              type="file"
              accept="image/*"
              style="display:none"
              @change="handleImageSelect"
            >
          </label>

          <input
            v-model="draftTagInput"
            placeholder="#タグ（カンマ区切り）"
            style="flex:1;border:none;background:#F5F5F4;border-radius:10px;
              padding:8px 11px;font-size:11px;font-family:inherit;
              color:#1C1917;box-sizing:border-box;outline:none"
            @keydown.enter.prevent="commitTags"
            @blur="commitTags"
          >

          <button
            :disabled="!draftContent.trim() || isPosting"
            :style="{
              padding: '8px 18px',
              borderRadius: '20px',
              border: 'none',
              background: draftContent.trim()
                ? 'linear-gradient(135deg,#F97316,#EAB308)'
                : 'rgba(234,88,12,.12)',
              color: draftContent.trim() ? 'white' : 'rgba(234,88,12,.4)',
              fontSize: '12px',
              fontWeight: '700',
              cursor: draftContent.trim() ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
              flexShrink: 0,
            }"
            type="button"
            @click="handlePost"
          >
            投稿
          </button>
        </div>

        <div
          v-if="imageHistory.length > 0"
          style="display:flex;gap:6px;margin-top:10px;overflow-x:auto"
        >
          <img
            v-for="(img, i) in imageHistory"
            :key="i"
            :src="img"
            style="width:38px;height:38px;object-fit:cover;border-radius:8px;
              cursor:pointer;flex-shrink:0;background:#F5F5F4"
            :style="draftImage === img
              ? { border: '2px solid #EA580C' }
              : { border: '2px solid #E7E5E4' }"
            @click="draftImage = img"
          >
        </div>
      </template>
    </div>

    <div style="flex:1;overflow-y:auto;padding:0 16px 16px">
      <div
        v-if="memosStore.filteredMemos.length === 0"
        style="text-align:center;padding:40px 0;
          font-size:13px;color:#A8A29E"
      >
        記録がありません
      </div>

      <div
        v-for="group in groupedMemos"
        :key="group.label"
      >
        <div
          style="font-size:12px;font-weight:700;color:#A8A29E;
            padding:12px 0 6px;letter-spacing:.5px"
        >
          {{ group.label }}
        </div>

        <div
          v-for="memo in group.memos"
          :key="memo.id"
          :style="{
            background: 'white',
            border: 'none',
            borderLeft: '4px solid #7C2D12',
            boxShadow: '0 2px 14px rgba(28,25,23,.07)',
            borderRadius: '18px',
            padding: memo.image ? '0 0 15px' : '14px 15px 14px 12px',
            marginBottom: '10px',
            cursor: 'pointer',
            overflow: 'hidden',
          }"
          @click="openEdit(memo)"
        >
          <img
            v-if="memo.image"
            :src="memo.image"
            style="width:100%;height:150px;object-fit:cover;
              display:block;margin-bottom:11px"
          >

          <div
            :style="{ padding: memo.image ? '0 15px' : '0' }"
          >
            <div
              :style="{
                fontSize: '11px',
                color: memo.date === todayStr() ? '#7C2D12' : '#A8A29E',
                fontWeight: memo.date === todayStr() ? '700' : '400',
                marginBottom: '7px',
              }"
            >
              {{ formatMemoDate(memo.date) }} {{ memo.time }}
            </div>

            <div
              style="font-size:13px;color:#44403C;line-height:1.65;
                white-space:pre-wrap;word-break:break-all"
              :style="{ marginBottom: memo.tags.length > 0 ? '8px' : '0' }"
            >
              {{ memo.content }}
            </div>

            <div
              v-if="memo.tags.length > 0"
              style="display:flex;gap:5px;flex-wrap:wrap"
            >
              <span
                v-for="tag in memo.tags"
                :key="tag"
                style="font-size:11px;color:#7C2D12;font-weight:700;cursor:pointer"
                @click.stop="memosStore.activeTag = tag"
              >
                #{{ tag }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="search-slide">
        <div
          v-if="showSearch"
          style="position:fixed;inset:0;z-index:300;display:flex;
            justify-content:flex-end"
        >
          <div
            style="position:absolute;inset:0;background:rgba(0,0,0,.4)"
            @click="showSearch = false"
          />
          <div
            style="position:relative;width:300px;max-width:90vw;
              height:100%;background:#FFFBF5;
              display:flex;flex-direction:column;overflow:hidden"
          >
            <div
              style="height:54px;padding:0 16px;flex-shrink:0;
                display:flex;align-items:center;gap:10px;
                background:white;box-shadow:0 2px 8px rgba(28,25,23,.05)"
            >
              <button
                style="background:none;border:none;cursor:pointer;
                  padding:0;display:flex;align-items:center"
                type="button"
                @click="showSearch = false"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#EA580C"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
              <span style="font-size:15px;font-weight:700;color:#1C1917">
                検索・絞り込み
              </span>
            </div>

            <div style="flex:1;overflow-y:auto;padding:14px 14px 30px">
              <div style="margin-bottom:16px">
                <div
                  style="display:flex;align-items:center;gap:8px;margin-bottom:14px;
                    background:white;border-radius:14px;padding:9px 14px;
                    box-shadow:0 2px 14px rgba(28,25,23,.07)"
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#A8A29E"
                    stroke-width="1.8"
                    stroke-linecap="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                  </svg>
                  <input
                    v-model="memosStore.searchQuery"
                    placeholder="キーワードで検索..."
                    style="flex:1;background:transparent;border:none;outline:none;
                      font-size:12px;color:#1C1917;font-family:inherit"
                  >
                </div>

                <div
                  style="font-size:12px;font-weight:700;color:#A8A29E;
                    margin-bottom:8px;letter-spacing:.5px"
                >
                  タグ
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button
                    v-for="tag in memosStore.allTags"
                    :key="tag"
                    :style="{
                      padding: '5px 12px',
                      borderRadius: '20px',
                      border: '1.5px solid',
                      borderColor: memosStore.activeTag === tag
                        ? '#EA580C' : 'rgba(234,88,12,.2)',
                      background: memosStore.activeTag === tag
                        ? '#FFF3E0' : 'white',
                      color: memosStore.activeTag === tag
                        ? '#EA580C' : '#78716C',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }"
                    type="button"
                    @click="memosStore.activeTag =
                      memosStore.activeTag === tag ? null : tag"
                  >
                    #{{ tag }}
                  </button>
                  <span
                    v-if="memosStore.allTags.length === 0"
                    style="font-size:12px;color:#A8A29E"
                  >
                    タグがありません
                  </span>
                </div>
              </div>

              <div>
                <div
                  style="font-size:11px;font-weight:700;color:#A8A29E;
                    margin-bottom:7px;letter-spacing:.5px"
                >
                  日付で絞り込み
                </div>

                <div
                  style="background:white;border-radius:16px;padding:12px 12px 8px;
                    margin-bottom:12px;box-shadow:0 2px 14px rgba(28,25,23,.07)"
                >
                  <div
                    style="display:flex;align-items:center;
                      justify-content:space-between;margin-bottom:8px"
                  >
                    <button
                      style="background:#FFE4C4;border:none;border-radius:9px;
                        width:26px;height:26px;cursor:pointer;
                        font-size:11px;color:#EA580C;font-weight:700"
                      type="button"
                      @click="prevMonth"
                    >
                      ◀
                    </button>
                    <span style="font-size:12px;font-weight:700;color:#1C1917">
                      {{ calYear }}年{{ calMonth + 1 }}月
                    </span>
                    <button
                      style="background:#FFE4C4;border:none;border-radius:9px;
                        width:26px;height:26px;cursor:pointer;
                        font-size:11px;color:#EA580C;font-weight:700"
                      type="button"
                      @click="nextMonth"
                    >
                      ▶
                    </button>
                  </div>

                  <div
                    style="display:grid;grid-template-columns:repeat(7,1fr);
                      gap:3px;margin-bottom:4px"
                  >
                    <div
                      v-for="w in ['日','月','火','水','木','金','土']"
                      :key="w"
                      style="text-align:center;font-size:9px;
                        color:#A8A29E;font-weight:600"
                    >
                      {{ w }}
                    </div>
                  </div>

                  <div
                    style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px"
                  >
                    <div
                      v-for="(day, i) in calDays"
                      :key="i"
                      :style="{
                        aspectRatio: '1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '9px',
                        cursor: day ? 'pointer' : 'default',
                        background: day && memosStore.dateFilter === day.dateStr
                          ? 'linear-gradient(135deg,#F97316,#EAB308)'
                          : day?.hasMemo ? '#FFE4C4' : '#F5F5F4',
                        color: day && memosStore.dateFilter === day.dateStr ? 'white'
                          : day?.hasMemo ? '#EA580C' : '#A8A29E',
                        fontWeight: day?.hasMemo
                          || memosStore.dateFilter === day?.dateStr ? '700' : '400',
                        fontSize: '11px',
                        border: day?.dateStr === todayStr()
                          && memosStore.dateFilter !== day?.dateStr
                          ? '1.5px solid #EA580C' : 'none',
                        boxSizing: 'border-box',
                      }"
                      @click="day && (memosStore.dateFilter =
                        memosStore.dateFilter === day.dateStr ? null : day.dateStr)"
                    >
                      {{ day?.d ?? '' }}
                    </div>
                  </div>

                  <div
                    style="display:flex;gap:10px;margin-top:8px;
                      font-size:9px;color:#A8A29E"
                  >
                    <div style="display:flex;align-items:center;gap:4px">
                      <div
                        style="width:9px;height:9px;border-radius:3px;background:#FFE4C4"
                      />
                      投稿あり
                    </div>
                    <div style="display:flex;align-items:center;gap:4px">
                      <div
                        style="width:9px;height:9px;border-radius:3px;background:#F5F5F4"
                      />
                      投稿なし
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style="padding:12px 16px;border-top:1px solid #F5F5F4">
              <button
                style="width:100%;padding:12px 0;border-radius:12px;
                  border:1.5px solid rgba(234,88,12,.3);background:white;
                  color:#EA580C;font-size:14px;font-weight:600;
                  cursor:pointer;font-family:inherit"
                type="button"
                @click="memosStore.clearFilter(); showSearch = false"
              >
                フィルタをリセット
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="editingMemo"
        style="position:fixed;inset:0;background:rgba(0,0,0,.5);
          z-index:200;display:flex;align-items:flex-end;justify-content:center"
        @click.self="editingMemo = null"
      >
        <div
          style="width:100%;max-width:430px;background:white;
            border-radius:24px 24px 0 0;padding:24px 20px 40px;
            max-height:80svh;overflow-y:auto"
        >
          <div
            style="width:36px;height:4px;border-radius:2px;
              background:#E7E5E4;margin:0 auto 20px"
          />
          <div
            style="font-size:16px;font-weight:700;
              color:#1C1917;margin-bottom:16px"
          >
            メモを編集
          </div>

          <textarea
            v-model="editContent"
            rows="5"
            :style="{
              ...inputStyle,
              resize: 'none',
              marginBottom: '12px',
            }"
          />
          <input
            v-model="editTags"
            placeholder="タグ（カンマ区切り）"
            :style="{ ...inputStyle, marginBottom: '20px' }"
          >

          <button
            style="width:100%;padding:14px 0;border-radius:14px;border:none;
              background:linear-gradient(135deg,#F97316,#EAB308);
              color:white;font-size:15px;font-weight:700;
              cursor:pointer;font-family:inherit;margin-bottom:10px"
            type="button"
            @click="handleUpdate"
          >
            更新する
          </button>
          <button
            style="width:100%;padding:12px 0;border-radius:14px;
              border:1.5px solid #FCA5A5;background:white;color:#DC2626;
              font-size:14px;font-weight:600;cursor:pointer;font-family:inherit"
            type="button"
            @click="handleDelete"
          >
            削除する
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.search-slide-enter-active,
.search-slide-leave-active {
  transition: transform 0.25s ease;
}

.search-slide-enter-from,
.search-slide-leave-to {
  transform: translateX(100%);
}
</style>
