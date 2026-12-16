// ==UserScript==
// @name         DJI ERP 京东物流轨迹捕获
// @namespace    https://github.com/chenzhenhao72/dji-rental-erp-web
// @version      1.3.1
// @description  在 jdl.com 完成验证后自动将轨迹 API 响应回传 ERP 弹窗（桌面/移动布局均适配）
// @match        *://*.jdl.com/*
// @match        *://jdl.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict'
  if (window.__djiJdTrackCaptureInstalled) return
  window.__djiJdTrackCaptureInstalled = true

  const SCRIPT_VERSION = '1.3.1'
  let lastSentKey = ''

  function getErpOpener() {
    try {
      const top = window.top
      if (top?.opener && !top.opener.closed) return top.opener
    } catch (_) {}
    try {
      if (window.opener && !window.opener.closed) return window.opener
    } catch (_) {}
    return null
  }

  function getTrackingNoFromUrl() {
    try {
      const search = window.top?.location?.search || location.search
      const params = new URLSearchParams(search)
      return params.get('waybillCodes') || params.get('waybillCode') || ''
    } catch (_) {}
    return ''
  }

  function isMobileTrackObj(obj) {
    return obj && typeof obj === 'object' && !Array.isArray(obj)
      && (Array.isArray(obj.waybillDayInfoList) || Array.isArray(obj.trackNodeGroupInfos))
  }

  function mobileToDesktop(json) {
    const mobileObj = json?.obj
    if (!isMobileTrackObj(mobileObj)) return null

    const waybillCode = getTrackingNoFromUrl()
    const traceAllVoList = []
    const groups = mobileObj.trackNodeGroupInfos
    if (Array.isArray(groups) && groups.length) {
      for (const g of groups) {
        const items = g.waybillDayInfoList || []
        if (!items.length) continue
        traceAllVoList.push({
          categoryName: g.categoryName || '',
          traceVoList: items.map(item => ({
            operateMessage: item.trackContent || '',
            operateTime: item.trackDayAndTime || 0,
            category: item.category ?? g.category ?? 0,
            extension: { operateSite: '' }
          }))
        })
      }
    } else if (Array.isArray(mobileObj.waybillDayInfoList) && mobileObj.waybillDayInfoList.length) {
      traceAllVoList.push({
        categoryName: '',
        traceVoList: mobileObj.waybillDayInfoList.map(item => ({
          operateMessage: item.trackContent || '',
          operateTime: item.trackDayAndTime || 0,
          category: item.category ?? 0,
          extension: { operateSite: '' }
        }))
      })
    }
    if (!traceAllVoList.length) return null

    return {
      code: json.code ?? 1,
      obj: [{ rawWaybillCode: waybillCode, traceAllVoList }]
    }
  }

  function isTrackUrl(url) {
    if (!url || typeof url !== 'string') return false
    const u = url.toLowerCase()
    return /tracknopin|tracknopingroup|groupflag=true|type=2&groupflag|querytrack|tracking\/query|waybilltrace|gettrace|querytrace|tracequery|logisticstrace|tracenode|waybill.*trace|trace.*waybill/i.test(u)
  }

  function looksLikeTrackJson(text) {
    if (!text || typeof text !== 'string' || text.length < 60 || text.length > 3_000_000) return false
    if (text.includes('waybillDayInfoList') && text.includes('trackContent')) return true
    if (text.includes('trackNodeGroupInfos')) return true
    const keys = ['traceAllVoList', 'rawWaybillCode', 'traceVoList', 'operateMessage', 'operateTime']
    let hit = 0
    for (const k of keys) {
      if (text.includes(k)) hit++
    }
    return hit >= 2
  }

  function normalizeTrackPayload(json) {
    if (!json || typeof json !== 'object') return null
    if (Array.isArray(json.obj) && json.obj.length) return json
    const mobile = mobileToDesktop(json)
    if (mobile) return mobile
    if (isMobileTrackObj(json.data?.obj)) {
      return mobileToDesktop({ code: json.code, obj: json.data.obj })
    }
    if (Array.isArray(json.data?.obj) && json.data.obj.length) {
      return { code: json.code ?? json.data.code ?? 1, obj: json.data.obj }
    }
    return null
  }

  function extractTrackingNo(json) {
    try {
      const normalized = normalizeTrackPayload(typeof json === 'string' ? JSON.parse(json) : json)
      const obj = normalized?.obj
      if (Array.isArray(obj) && obj[0]?.rawWaybillCode) return obj[0].rawWaybillCode
      return getTrackingNoFromUrl() || null
    } catch (_) {}
    return getTrackingNoFromUrl() || null
  }

  function debugToOpener(step, data) {
    const opener = getErpOpener()
    if (!opener) return
    try {
      opener.postMessage({ type: 'JD_TRACK_DEBUG', step, data, version: SCRIPT_VERSION }, '*')
    } catch (_) {}
  }

  function notifyOpener(json) {
    const normalized = normalizeTrackPayload(json)
    if (!normalized) return
    const opener = getErpOpener()
    if (!opener) {
      debugToOpener('no_opener', { frame: window.top === window ? 'top' : 'child' })
      return
    }
    const trackingNo = extractTrackingNo(normalized) || getTrackingNoFromUrl()
    const jsonStr = JSON.stringify(normalized)
    const dedupeKey = trackingNo + ':' + jsonStr.length
    if (dedupeKey === lastSentKey) return
    lastSentKey = dedupeKey

    const payload = { type: 'JD_TRACK_JSON', json: jsonStr, trackingNo }
    try {
      opener.postMessage(payload, '*')
      debugToOpener('sent', { trackingNo, jsonLen: jsonStr.length, mobile: isMobileTrackObj(json?.obj) })
    } catch (err) {
      debugToOpener('send_error', { err: String(err) })
    }
  }

  function notifyReady() {
    if (window.top !== window) return
    const opener = getErpOpener()
    if (!opener) return
    try {
      opener.postMessage({ type: 'JD_TRACK_CAPTURE_READY', version: SCRIPT_VERSION, viewport: window.innerWidth }, '*')
    } catch (_) {}
  }

  function xhrResponseToText(xhr) {
    if (xhr.responseType === 'json' && xhr.response && typeof xhr.response === 'object') {
      try { return JSON.stringify(xhr.response) } catch (_) {}
    }
    if (typeof xhr.responseText === 'string') return xhr.responseText
    if (typeof xhr.response === 'string') return xhr.response
    return ''
  }

  function handleResponseText(text, meta = {}) {
    if (!text || !text.trim()) return
    if (!looksLikeTrackJson(text)) return
    try {
      const parsed = JSON.parse(text)
      const normalized = normalizeTrackPayload(parsed)
      if (!normalized) return
      debugToOpener('response', {
        via: meta.via || 'unknown',
        url: meta.url ? String(meta.url).slice(-80) : '',
        objLen: normalized.obj?.length,
        mobile: isMobileTrackObj(parsed?.obj),
        viewport: window.innerWidth,
        frame: window.top === window ? 'top' : 'child'
      })
      notifyOpener(parsed)
    } catch (err) {
      debugToOpener('parse_error', { err: String(err) })
    }
  }

  function inspectResponseText(text, url, via) {
    const urlHit = isTrackUrl(url)
    const bodyHit = looksLikeTrackJson(text)
    if (!urlHit && !bodyHit) return
    debugToOpener(urlHit ? 'hook_' + via : 'hook_body_' + via, {
      url: String(url || '').slice(-80),
      bodyHit,
      viewport: window.innerWidth,
      frame: window.top === window ? 'top' : 'child'
    })
    handleResponseText(text, { via, url })
  }

  function wrapFetch(impl) {
    return function (...args) {
      const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || ''
      return impl.apply(this, args).then((res) => {
        res.clone().text().then((text) => {
          inspectResponseText(text, url, 'fetch')
        }).catch(() => {})
        return res
      })
    }
  }

  let nativeFetch = window.fetch.bind(window)
  const hookedFetch = wrapFetch((...args) => nativeFetch(...args))
  try {
    Object.defineProperty(window, 'fetch', {
      configurable: true,
      enumerable: true,
      get() { return hookedFetch },
      set(fn) {
        if (typeof fn === 'function') nativeFetch = fn.bind(window)
      }
    })
  } catch (_) {
    window.fetch = hookedFetch
  }

  const XHR = window.XMLHttpRequest
  if (XHR) {
    const origOpen = XHR.prototype.open
    const origSend = XHR.prototype.send
    XHR.prototype.open = function (method, url, ...rest) {
      this.__djiTrackUrl = url
      return origOpen.call(this, method, url, ...rest)
    }
    XHR.prototype.send = function (...args) {
      this.addEventListener('load', function () {
        inspectResponseText(xhrResponseToText(this), this.__djiTrackUrl, 'xhr')
      })
      return origSend.apply(this, args)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notifyReady)
  } else {
    notifyReady()
  }
})()
