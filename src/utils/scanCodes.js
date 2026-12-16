/** Decode identifiers, never navigate to or fetch the scanned address. */
export function classifyScanCode(raw, kind = 'device', origin = window.location.origin) {
  const value = String(raw ?? '').trim()
  if (!value || value.length > 512 || value.startsWith('//') || !['device', 'tracking'].includes(kind)) return null
  if (kind === 'tracking') {
    return /^[A-Za-z0-9-]{6,64}$/.test(value) ? { codeType: 'TRACKING', code: value } : null
  }
  if (/^(https?:\/\/|\/)/i.test(value)) {
    try {
      const url = new URL(value, origin)
      const match = url.pathname.match(/^\/eq\/([A-Za-z0-9_-]{16,64})\/?$/)
      // Printed labels can retain a previous domain. Keep only the fixed token path;
      // the scanned host is never fetched or navigated, and our backend validates the token.
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !match) return null
      return { codeType: 'TOKEN', code: match[1] }
    } catch { return null }
  }
  return /^[A-Za-z0-9_-]{1,128}$/.test(value) ? { codeType: 'SN', code: value } : null
}

/** Stable request keys also work in manual-only HTTP/older mobile contexts. */
export function createScanRequestId(random = globalThis.crypto) {
  if (typeof random?.randomUUID === 'function') return random.randomUUID()
  if (typeof random?.getRandomValues !== 'function') throw new Error('浏览器缺少随机编号能力，请使用新版浏览器或 HTTPS 打开系统')
  const bytes = random.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
