/** ローカルタイムで今日の日付を 'YYYY-MM-DD' で返す */
export function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Dateオブジェクトを 'YYYY-MM-DD' に変換する */
export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 'YYYY-MM-DD' をDateオブジェクトに変換する */
export function fromDateStr(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  if (y === undefined || m === undefined || d === undefined) {
    throw new Error(`Invalid date string: ${s}`)
  }
  return new Date(y, m - 1, d)
}

/** n日前の日付を 'YYYY-MM-DD' で返す */
export function daysAgoStr(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return toDateStr(d)
}
