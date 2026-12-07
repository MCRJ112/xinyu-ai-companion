export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 5) return '夜深了'
  if (hour < 9) return '早上好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function formatClock(iso: string): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function dateLabel(iso: string): string {
  const date = new Date(iso)
  const today = new Date()
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diff = Math.round((todayStart.getTime() - dateStart.getTime()) / 86_400_000)
  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'
  if (diff === 2) return '前天'
  if (diff > 2 && diff < 7) {
    return new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(date)
  }
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(date)
}

export function fullDate(date = new Date()): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(date)
}

export function relativeTime(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (date.getTime() >= todayStart) return formatClock(iso)
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(date)
}

export function makeTitle(text: string): string {
  const cleaned = text
    .replace(/[\r\n]+/g, ' ')
    .replace(/^[#>*\-\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return '新的对话'
  return cleaned.length > 24 ? `${cleaned.slice(0, 24)}…` : cleaned
}

export function sessionPreview(title: string, content: string): string {
  const text = content.replace(/[#>*`_\-\n]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text) return title
  return text.length > 42 ? `${text.slice(0, 42)}…` : text
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

export const MOOD_LABELS: Record<number, string> = {
  1: '很难受',
  2: '有点低落',
  3: '说不上来',
  4: '还不错',
  5: '很好'
}

export const MOOD_COLORS: Record<number, string> = {
  1: '#8E6B78',
  2: '#B28676',
  3: '#B8A78A',
  4: '#7FA08B',
  5: '#4E806C'
}

export const EMOTIONS = [
  '焦虑',
  '疲惫',
  '孤独',
  '难过',
  '生气',
  '迷茫',
  '有压力',
  '平静',
  '开心',
  '失眠',
  '委屈',
  '感激'
]

export const CRISIS_PATTERNS: RegExp[] = [
  /自杀/,
  /自残/,
  /自伤/,
  /不想活(了|着)?/,
  /活不下去/,
  /想死(?!你)/,
  /死了算了/,
  /结束(自己的)?生命/,
  /结束这一切/,
  /割腕/,
  /跳楼/,
  /跳河/,
  /吞药/,
  /安眠药.*(吃|吞|多)/,
  /没有(人)?在乎我.*(死|活)/,
  /kill\s+myself/i,
  /suicid/i,
  /self[-\s]?harm/i,
  /end\s+my\s+life/i,
  /don'?t\s+want\s+to\s+live/i
]

export function detectCrisis(text: string): boolean {
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text))
}
