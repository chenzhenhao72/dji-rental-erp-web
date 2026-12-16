export const VIDEO_EXTENSIONS = ['mp4', 'webm', 'ogg', 'mov', 'avi', 'wmv', 'flv', 'mkv']

export const VIDEO_PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">' +
  '<rect width="300" height="200" fill="#1e293b"/>' +
  '<polygon points="120,70 120,130 180,100" fill="#fff" opacity="0.9"/>' +
  '<text x="150" y="170" fill="#fff" font-size="14" text-anchor="middle" font-family="sans-serif">视频</text>' +
  '</svg>'
)

export function isVideoFile(file) {
  const name = file?.name || file?.url || ''
  const ext = name.split('.').pop()?.toLowerCase()
  return VIDEO_EXTENSIONS.includes(ext)
}

export function getOssThumbnailUrl(url) {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) return null
  return url + (url.includes('?') ? '&' : '?') + 'x-oss-process=video/snapshot,t_0,f_jpg,w_300,h_200'
}

export function captureVideoFrame(videoUrl) {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    if (!videoUrl.startsWith('blob:') && !videoUrl.startsWith('data:')) {
      video.crossOrigin = 'anonymous'
    }
    const timeout = setTimeout(() => { video.remove(); resolve(null) }, 8000)
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.5, video.duration * 0.1)
    }
    video.onseeked = () => {
      clearTimeout(timeout)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 300
        canvas.height = 200
        const ctx = canvas.getContext('2d')
        ctx.drawImage(video, 0, 0, 300, 200)
        ctx.fillStyle = 'rgba(0,0,0,.55)'
        const tw = ctx.measureText('视频').width
        const tx = (300 - tw) / 2
        ctx.beginPath()
        if (ctx.roundRect) ctx.roundRect(tx - 6, 176, tw + 12, 20, 10)
        else ctx.rect(tx - 6, 176, tw + 12, 20)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.font = '12px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('视频', 150, 186)
        resolve(canvas.toDataURL('image/jpeg', 0.8))
      } catch {
        resolve(null)
      }
      video.remove()
    }
    video.onerror = () => { clearTimeout(timeout); resolve(null); video.remove() }
    video.src = videoUrl
    video.load()
  })
}

export function prepareVideoUploadFile(file) {
  if (!isVideoFile(file)) return file
  if (!file._realUrl) file._realUrl = file.url
  const thumb = getOssThumbnailUrl(file.url)
  if (thumb) {
    file.url = thumb
  } else if (file.raw) {
    file.url = VIDEO_PLACEHOLDER
  }
  return file
}

export function captureVideoUploadThumbnail(raw, onDone) {
  let url
  try {
    url = URL.createObjectURL(raw)
  } catch {
    onDone(VIDEO_PLACEHOLDER)
    return
  }
  captureVideoFrame(url).then((dataUrl) => {
    URL.revokeObjectURL(url)
    onDone(dataUrl || VIDEO_PLACEHOLDER)
  }).catch(() => {
    URL.revokeObjectURL(url)
    onDone(VIDEO_PLACEHOLDER)
  })
}
