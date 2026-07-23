export function parseEffortMinutes(effort?: string): number {
  if (!effort) return 30

  const text = effort.trim().toLowerCase()
  if (!text) return 30

  const hourMatch = text.match(/(\d+(?:\.\d+)?)(?:[〜~](\d+(?:\.\d+)?))?\s*(?:時間|h|hour|hours)/)
  const minuteMatch = text.match(/(\d+)(?:[〜~](\d+))?\s*(?:分|m|min|mins|minute|minutes)/)
  const plainNumberMatch = text.match(/^(\d+)$/)

  if (hourMatch?.[1]) {
    const start = Number(hourMatch[1])
    const end = hourMatch[2] ? Number(hourMatch[2]) : start
    return Math.max(1, Math.round(((start + end) / 2) * 60))
  }
  if (minuteMatch?.[1]) {
    const start = Number(minuteMatch[1])
    const end = minuteMatch[2] ? Number(minuteMatch[2]) : start
    return Math.max(1, Math.round((start + end) / 2))
  }

  if (plainNumberMatch?.[1]) {
    return Math.max(1, Number(plainNumberMatch[1]))
  }

  return 30
}
