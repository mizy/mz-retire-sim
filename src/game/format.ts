export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function formatYuan(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  if (abs >= 10_000) {
    return `${sign}${(abs / 10_000).toFixed(1)} 万`
  }
  return `${sign}${Math.round(abs).toLocaleString('zh-CN')} 元`
}

export function formatYuanExact(amount: number): string {
  return `¥ ${Math.round(amount).toLocaleString('zh-CN')}`
}

export function formatPercent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`
}

export function formatAge(age: number): string {
  const years = Math.floor(age)
  const months = Math.min(11, Math.floor((age - years) * 12))
  return months > 0 ? `${years} 岁 ${months} 个月` : `${years} 岁`
}

export function formatDay(day: number): string {
  return `第 ${Math.max(0, Math.floor(day))} 天`
}

export function monthLabel(month: number): string {
  return `第 ${month + 1} 个月`
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
