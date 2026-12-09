import type { Lang } from '@/i18n'

/** Human readable remaining time, e.g. "2 ngày 4 giờ", "5 giờ 20 phút", "12 phút". */
export function formatTimeLeft(seconds: number, lang: Lang): string {
  const s = Math.max(0, Math.floor(seconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const vi = lang === 'vi'
  if (d > 0) return vi ? `${d} ngày ${h} giờ` : `${d}d ${h}h`
  if (h > 0) return vi ? `${h} giờ ${m} phút` : `${h}h ${m}m`
  return vi ? `${Math.max(1, m)} phút` : `${Math.max(1, m)}m`
}

export type Urgency = 'normal' | 'soon' | 'urgent'

/** soon: under 48 hours, urgent: under 12 hours. */
export function urgencyOf(secondsLeft: number): Urgency {
  if (secondsLeft < 12 * 3600) return 'urgent'
  if (secondsLeft < 48 * 3600) return 'soon'
  return 'normal'
}
