let previewHistoryActive = false

export function pushPreviewHistory() {
  if (previewHistoryActive) return
  history.pushState({ overlayPreview: true }, '')
  previewHistoryActive = true
}

export function popPreviewHistory(fromPopstate = false) {
  if (!previewHistoryActive) return
  previewHistoryActive = false
  if (!fromPopstate) history.back()
}

export function bindPreviewHistory(onCloseFromBack) {
  const handler = () => {
    if (!previewHistoryActive) return
    previewHistoryActive = false
    onCloseFromBack()
  }
  window.addEventListener('popstate', handler)
  return () => window.removeEventListener('popstate', handler)
}
