export function dailySeed(date: Date = new Date()): number {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return Number(`${y}${m}${d}`)
}

export function dailyLabel(seed: number): string {
  const s = String(seed)
  if (s.length !== 8) return `Seed ${seed}`
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
}
