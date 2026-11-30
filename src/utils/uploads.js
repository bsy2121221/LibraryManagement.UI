// API origin for uploaded files. In dev (VITE_API_BASE_URL=/api) this is empty and
// Vite/Vercel proxies /uploads to the API. In production with an absolute API URL,
// relative paths like /uploads/... must be rewritten to that host.
function apiOrigin() {
  const base = import.meta.env.VITE_API_BASE_URL || '/api'
  if (!/^https?:\/\//i.test(base)) return ''
  try {
    return new URL(base).origin
  } catch {
    return ''
  }
}

export function uploadUrl(value) {
  const url = String(value ?? '').trim()
  if (!url) return null
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('/') && !url.startsWith('//')) {
    const origin = url.startsWith('/uploads/') ? apiOrigin() : ''
    return origin ? `${origin}${url}` : url
  }
  return null
}

// "YYYY-MM-DD" for <input type="date"> from an API DateOnly or UTC DateTime
export function toDateInputValue(value) {
  if (!value) return ''
  const raw = String(value)
  if (!raw.includes('T')) return raw.slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(raw))
}

export function initials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
