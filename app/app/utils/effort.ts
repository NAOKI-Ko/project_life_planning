export function parseEffortMinutes(effort?: string): number {
  if (!effort) return 15

  const text = effort.trim().toLowerCase()
  if (!text) return 15

  const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:時間|h|hour|hours)/)
  const minuteMatch = text.match(/(\d+)\s*(?:分|m|min|mins|minute|minutes)/)
  const plainNumberMatch = text.match(/^(\d+)$/)

  const hours = hourMatch?.[1] ? Number(hourMatch[1]) : 0
  const minutes = minuteMatch?.[1] ? Number(minuteMatch[1]) : 0

  if (hours > 0 || minutes > 0) {
    return Math.max(1, Math.round(hours * 60 + minutes))
  }

  if (plainNumberMatch?.[1]) {
    return Math.max(1, Number(plainNumberMatch[1]))
  }

  return 15
}
