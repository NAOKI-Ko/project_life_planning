import { fromDateStr } from '~/utils/date'

export function calcAge(birthDate: string): number {
  if (!birthDate) return 0
  const birth = fromDateStr(birthDate)
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const m = today.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--
  return Math.max(0, age)
}

export function targetDate(birthDate: string, targetAge: number): Date {
  const birth = fromDateStr(birthDate)
  return new Date(birth.getFullYear() + targetAge, birth.getMonth(), birth.getDate())
}

export function healthDate(birthDate: string, healthAge: number): Date {
  const birth = fromDateStr(birthDate)
  return new Date(birth.getFullYear() + healthAge, birth.getMonth(), birth.getDate())
}

export function remainingDays(birthDate: string, targetAge: number): number {
  if (!birthDate) return 0
  const end = targetDate(birthDate, targetAge)
  const diff = end.getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function remainingHours(birthDate: string, targetAge: number): number {
  if (!birthDate) return 0
  const end = targetDate(birthDate, targetAge)
  const diff = end.getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60)))
}

export function passedPct(birthDate: string, targetAge: number): number {
  if (!birthDate) return 0
  const birth = fromDateStr(birthDate)
  const end = targetDate(birthDate, targetAge)
  const total = end.getTime() - birth.getTime()
  const passed = Date.now() - birth.getTime()
  if (total <= 0) return 100
  return Math.min(100, Math.max(0, Math.round((passed / total) * 100)))
}

export function fmtNumber(n: number): string {
  return n.toLocaleString()
}
