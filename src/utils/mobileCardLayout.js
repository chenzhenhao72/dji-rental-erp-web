const fullWidthLabels = new Set(['操作', '详情', '操作项'])
const compactVisualLimit = 16

export const compactVisualLength = value => [...String(value ?? '')].reduce((length, character) => length + (character.codePointAt(0) > 0x7f ? 2 : 1), 0)

export function resolveMobileFieldSpan({ label = '', values = [], mobileSpan, hasAction = false } = {}) {
  if (mobileSpan === 'half' || mobileSpan === 'full') return mobileSpan
  const longestValue = Math.max(0, ...values.map(compactVisualLength))
  return fullWidthLabels.has(label) || hasAction || longestValue > compactVisualLimit ? 'full' : 'half'
}

export function resolveMobileFieldSpans(fields = [], rows = [], context = {}) {
  return Object.fromEntries(fields.map(field => [field.id, resolveMobileFieldSpan({
    label: field.label,
    mobileSpan: field.mobileSpan,
    values: rows.map(row => field.value?.(row, context) ?? '')
  })]))
}
