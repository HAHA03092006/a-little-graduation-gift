const noop = () => {}
const MAX_AGE = 10 * 60 * 1000 // Less than the server's 15-minute duplicate window.
const STORE = 'gift-pending-events-v1'
const maxPending = 60
const retryDelays = [1500, 5000, 15000, 45000, 90000]

// Some in-app browsers have Web Crypto but no randomUUID.
function eventId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}

export function startMetrics(config) {
  try {
    if (!config || location.origin !== 'https://haha03092006.github.io' ||
        !/^\/a-little-graduation-gift\/(index\.html)?$/.test(location.pathname) ||
        !globalThis.crypto?.getRandomValues) return noop
    const {ticket, url} = config
    const endpoint = new URL(url)
    if (endpoint.protocol !== 'https:' || url !== endpoint.origin + '/v1/events' ||
        typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{32,192}$/.test(ticket)) return noop

    // No album keys, passwords, links, photo IDs or viewer identity in storage.
    const pending = new Map()
    function remember() {
      try {
        if (!pending.size) sessionStorage.removeItem(STORE)
        else sessionStorage.setItem(STORE, JSON.stringify(Array.from(pending.values(), e => [e.type,e.id,e.created])))
      } catch { /* Embedded browsers may only allow in-memory retries. */ }
    }
    function remove(e) {
      clearTimeout(e.timer)
      pending.delete(e.id)
      remember()
    }
    async function send(e) {
      if (e.sending || !pending.has(e.id)) return
      clearTimeout(e.timer)
      if (Date.now()-e.created >= MAX_AGE) return remove(e)
      e.sending = true
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 9000)
      try {
        const res = await fetch(url, {
          method:'POST', mode:'cors', credentials:'omit', referrerPolicy:'no-referrer',
          redirect:'error', keepalive:e.tries===0 || document.hidden, signal:controller.signal,
          headers:{'Content-Type':'text/plain'}, body:JSON.stringify({ticket,id:e.id,type:e.type})
        })
        if (res.status===204 || [400,401,403,404,405,413,415].includes(res.status)) return remove(e)
      } catch { /* Resume the same event, never mint another ID for a retry. */ }
      finally {clearTimeout(timeout); e.sending=false}
      const delay=retryDelays[Math.min(e.tries++,retryDelays.length-1)]
      e.timer=setTimeout(()=>send(e), Math.min(delay, Math.max(0,MAX_AGE-(Date.now()-e.created))))
    }
    function add(type,id,created) {
      if (pending.has(id)) return
      if (pending.size>=maxPending) remove(Array.from(pending.values()).find(e=>e.type==='view')||pending.values().next().value)
      const e={type,id,created,tries:0}
      pending.set(id,e)
      remember()
      void send(e)
    }
    try {
      const queue=JSON.parse(sessionStorage.getItem(STORE)||'[]')
      if (Array.isArray(queue)) for (const [type,id,created] of queue.slice(-maxPending)) {
        if (['open','view'].includes(type) && typeof id==='string' && /^[\da-f-]{36}$/.test(id) &&
            Number.isFinite(created) && created<=Date.now() && Date.now()-created<MAX_AGE) add(type,id,created)
      }
    } catch { /* No usable queue. */ }
    function resume(){for(const e of pending.values())void send(e)}
    addEventListener('online',resume)
    addEventListener('pageshow',resume)
    document.addEventListener('visibilitychange',resume)
    const report=type=>{try{add(type,eventId(),Date.now())}catch{/* Keep the album available. */}}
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
