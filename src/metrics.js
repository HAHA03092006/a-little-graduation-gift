const noop = () => {}

async function submit(url, body) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 1200))
    try {
      const res = await fetch(url, {
        method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer',
        redirect: 'error', keepalive: true, headers: {'Content-Type': 'text/plain'}, body
      })
      if (res.status < 500 && res.status !== 408) return
    } catch {
      // Retry a network failure once, reusing the event ID for deduplication.
    }
  }
}

// The write-only ticket is available only after a successful unlock.
export function startMetrics(config) {
  try {
    if (!config || location.origin !== 'https://haha03092006.github.io' ||
        !/^\/a-little-graduation-gift\/(index\.html)?$/.test(location.pathname) ||
        !globalThis.crypto?.randomUUID) return noop
    const {ticket, url} = config
    const endpoint = new URL(url)
    if (endpoint.protocol !== 'https:' || url !== endpoint.origin + '/v1/events' ||
        typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{32,192}$/.test(ticket)) return noop
    const report = type => {
      try {
        const body = JSON.stringify({ticket, id: crypto.randomUUID(), type})
        void submit(url, body).catch(noop)
      } catch { /* Statistics must never block the gift. */ }
    }
    report('open')
    return () => report('view')
  } catch { return noop }
}

// Count only the centered tour card after a continuous second in the foreground.
export function watchFocus(frame, report) {
  if (!report || report === noop) return noop
  let timer
  const ready = new MutationObserver(schedule)
  function stop() {
    clearTimeout(timer)
    ready.disconnect()
    document.removeEventListener('visibilitychange', schedule)
  }
  function schedule() {
    clearTimeout(timer)
    if (!frame.classList.contains('ag-ready')) return
    ready.disconnect()
    if (!document.hidden) timer = setTimeout(() => {
      stop()
      if (frame.isConnected && !document.hidden) report()
    }, 1000)
  }
  ready.observe(frame, {attributes: true, attributeFilter: ['class']})
  document.addEventListener('visibilitychange', schedule)
  schedule()
  return stop
}
