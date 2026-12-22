export interface ShareCardData {
  score: number
  outcome: string | null
  bestStreak: number
  flowSeconds: number
  missed: number
  achievements: string[]
  url?: string
}

function outcomeLabel(outcome: string | null): string {
  if (outcome === 'shipped') return 'SHIPPED IT'
  if (outcome === 'burnout') return 'BURNOUT'
  return 'ALMOST SHIPPED'
}

export async function shareScoreCard(data: ShareCardData): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (typeof document === 'undefined') return 'cancelled'
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')
  if (!ctx) return 'cancelled'

  // Background
  const grad = ctx.createLinearGradient(0, 0, 1200, 630)
  grad.addColorStop(0, '#070B14')
  grad.addColorStop(1, '#0F172A')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1200, 630)

  // Title
  ctx.fillStyle = '#22D3EE'
  ctx.font = 'bold 72px monospace'
  ctx.fillText('TABSTORM', 80, 120)
  ctx.fillStyle = '#94A3B8'
  ctx.font = '24px sans-serif'
  ctx.fillText('Survive the notification flood. Ship the task.', 80, 160)

  // Score
  ctx.fillStyle = '#F8FAFC'
  ctx.font = 'bold 120px monospace'
  ctx.fillText(String(data.score), 80, 320)
  ctx.fillStyle = '#94A3B8'
  ctx.font = '28px monospace'
  ctx.fillText('DEEP WORK SCORE', 80, 360)

  // Outcome
  ctx.fillStyle = data.outcome === 'shipped' ? '#A3E635' : data.outcome === 'burnout' ? '#FB7185' : '#FBBF24'
  ctx.font = 'bold 40px monospace'
  ctx.fillText(outcomeLabel(data.outcome), 80, 430)

  // Stats
  ctx.fillStyle = '#E2E8F0'
  ctx.font = '26px monospace'
  ctx.fillText(`Best combo: x${data.bestStreak}`, 80, 500)
  ctx.fillText(`Time in flow: ${Math.floor(data.flowSeconds)}s`, 80, 540)
  ctx.fillText(`Missed pings: ${data.missed}`, 80, 580)

  // Achievements
  ctx.fillStyle = '#FBBF24'
  ctx.font = '22px monospace'
  ctx.fillText(data.achievements.slice(0, 4).join('  ·  '), 620, 500)

  // URL
  ctx.fillStyle = '#64748B'
  ctx.font = '20px sans-serif'
  ctx.fillText(data.url ?? 'tabstorm.vercel.app', 620, 580)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return 'cancelled'
  const file = new File([blob], 'tabstorm-score.png', { type: 'image/png' })

  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean
    share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>
  }

  if (typeof nav.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({ files: [file], title: 'TABSTORM score', text: 'Can you beat my score?' })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
      // fall through to download
    }
  }

  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = 'tabstorm-score.png'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(objectUrl)
  return 'downloaded'
}
