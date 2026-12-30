import {
  createElement, Heart, Play, Pause, ChevronLeft, ChevronRight, Mail, BookOpen,
  X, Download, ZoomIn, ZoomOut, Maximize, Minimize, RefreshCw, LoaderCircle, Flower2
} from 'lucide'
import './album.css'
import { watchFocus } from './metrics.js'

const favKey = 'graduation.garden.hearts.v1'
const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
const fmt = n => String(n).padStart(2, '0')
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const economical = () => navigator.connection?.saveData || navigator.deviceMemory <= 2
const cat = photo => photo.category || 'Kỉ niệm'
const ratio = photo => photo.width / photo.height || 0.75

function node(tag, cls, text) {
  const el = document.createElement(tag)
  if (cls) el.className = 'ag-' + cls
  if (text != null) el.textContent = text
  return el
}

function icon(symbol) {
  const svg = createElement(symbol)
  svg.setAttribute('aria-hidden', 'true')
  return svg
}

function label(button, title) {
  button.title = title
  button.setAttribute('aria-label', title)
}

function control(symbol, title, run, cls = 'icon') {
  const button = node('button', cls)
  button.type = 'button'
  label(button, title)
  if (symbol) button.append(icon(symbol))
  button.addEventListener('click', run)
  return button
}

function onward(ctx, scene) {
  const book = scene === 'book'
  const title = book ? 'Mở sổ kỉ niệm' : 'Đến tâm thư'
  const button = control(book ? BookOpen : Mail, title, () => ctx.go(scene), 'next')
  button.append(title)
  return button
}

function photoElement(photo) {
  const image = node('img')
  image.alt = photo.alt || cat(photo)
  image.draggable = false
  image.decoding = 'async'
  return image
}

// Một ảnh có thể rời khỏi khung nhìn trước khi trình duyệt nhận được dữ liệu.
async function renderThumb(ctx, photo, frame) {
  if (!frame.isConnected || !frame.classList.contains('ag-blank')) return
  frame.classList.remove('ag-blank')
  const image = photoElement(photo)
  try {
    image.src = await ctx.url(photo.id, 'thumb')
    if (!frame.isConnected || frame.classList.contains('ag-sharp')) return
    await image.decode()
    if (!frame.isConnected || frame.classList.contains('ag-sharp')) return
    if (frame.classList.contains('ag-ready')) image.style.animation = 'none'
    frame.replaceChildren(image)
    frame.classList.add('ag-ready')
  } catch {
    if (frame.classList.contains('ag-ready')) return
    frame.replaceChildren(icon(RefreshCw), node('span', '', 'Nhấn để xem ảnh'))
    frame.classList.add('ag-error')
  }
}

function readHearts() {
  try {
    const ids = JSON.parse(localStorage.getItem(favKey))
    return new Set(Array.isArray(ids) ? ids : [])
  } catch {
    return new Set()
  }
}

export function createAlbum(ctx) {
  const list = ctx.photos
  const byId = new Map(list.map(p => [p.id, p]))
  const all = list.map(p => p.id)
  const hearts = readHearts()
  let galleryRefresh, cleanup, viewer

  function mark(button, id) {
    const on = hearts.has(id)
    button.setAttribute('aria-pressed', String(on))
    label(button, on ? 'Bỏ yêu thích' : 'Yêu thích')
  }

  function heartButton(getId) {
    const btn = control(Heart, 'Yêu thích', () => {
      const id = getId()
      if (hearts.has(id)) hearts.delete(id)
      else {
        hearts.add(id)
        ctx.sfx?.('bell')
      }
      mark(btn, id)
      try { localStorage.setItem(favKey, JSON.stringify([...hearts])) }
      catch { label(btn, 'Trình duyệt chỉ cho phép lưu trong lần xem này') }
      galleryRefresh?.(id)
    }, 'heart')
    mark(btn, getId())
    return btn
  }

  function dispose() {
    viewer?.close()
    cleanup?.()
    cleanup = galleryRefresh = null
  }

  function gallery(el) {
    dispose()
    const root = node('section', 'gallery')
    const intro = node('div', 'intro')
    const count = node('span', 'total')
    count.setAttribute('aria-live', 'polite')
    const title = node('h1', 'title', 'All Memories')
    intro.append(title, count, onward(ctx, 'letter'))

    const toolbar = node('div', 'toolbar')
    const filters = node('div', 'filters')
    filters.setAttribute('role', 'group')
    filters.setAttribute('aria-label', 'Lọc ảnh')
    const grid = node('div', 'grid')
    const end = node('div', 'end')
    end.append(onward(ctx, 'letter'))
    const noFav = node('div', 'empty')
    noFav.append(icon(Heart), node('p', '', 'Chạm vào trái tim trên ảnh để giữ lại những khoảnh khắc chị thích.'))
    toolbar.append(filters)
    root.append(intro, toolbar, grid, noFav, end)
    el.append(root)
    root.addEventListener('scroll', () => root.classList.toggle('ag-scrolled', root.scrollTop > 32), {passive:true})

    const likes = Symbol('liked')
    const categories = new Set(list.map(cat))
    const first = ['Gia đình', 'Bạn bè'].filter(name => categories.has(name))
    const options = [...new Set([null, likes, ...first, ...categories])]
    let current = null
    let ids, entries
    const observer = new IntersectionObserver(changes => {
      for (const {isIntersecting, target} of changes) {
        if (!isIntersecting) continue
        observer.unobserve(target)
        renderThumb(ctx, byId.get(target.dataset.id), target)
      }
    }, { root, rootMargin: '320px 0px' })

    // Dùng kích thước gốc để xếp cột trước khi ảnh tải, tránh nhảy vị trí.
    function arrange() {
      const width = grid.clientWidth
      if (!width || !entries) return
      const gap = width < 600 ? 10 : 19
      const columns = clamp(Math.floor(width / 245), 2, 5)
      const w = (width - gap * (columns - 1)) / columns
      const levels = Array(columns).fill(0)
      for (const [photo, card] of entries) {
        const col = levels.indexOf(Math.min(...levels))
        const h = w / ratio(photo)
        Object.assign(card.style, {
          width: w + 'px', height: h + 'px',
          transform: 'translate(' + (w + gap) * col + 'px,' + levels[col] + 'px)'
        })
        levels[col] += h + gap
      }
      grid.style.height = Math.max(...levels) + 'px'
    }
    const resize = new ResizeObserver(arrange)
    resize.observe(grid)

    function draw() {
      observer.disconnect()
      const photos = list.filter(p => current === null || (current === likes ? hearts.has(p.id) : cat(p) === current))
      ids = photos.map(p => p.id)
      noFav.hidden = ids.length !== 0
      end.hidden = !ids.length
      count.textContent = ids.length + ' ảnh'
      entries = photos.map((photo, i) => {
        const card = node('article', 'card')
        const frame = control(null, 'Xem ảnh ' + (i + 1) + ' · ' + (photo.alt || cat(photo)), () => open(photo.id, ids), 'thumb')
        frame.classList.add('ag-blank')
        frame.dataset.id = photo.id
        const fav = heartButton(() => photo.id)
        card.append(frame, fav)
        observer.observe(frame)
        return [photo, card, fav]
      })
      grid.replaceChildren(...entries.map(entry => entry[1]))
      arrange()
      ;[...filters.children].forEach((button, i) => button.setAttribute('aria-pressed', String(current === options[i])))
    }

    for (const choice of options) {
      const title = choice === likes ? 'Yêu thích' : choice || 'Tất cả'
      const button = control(choice === likes ? Heart : null, title, () => {
        current = choice
        root.scrollTop = 0
        draw()
        filters.scrollTo({ left: button.offsetLeft - (filters.clientWidth - button.offsetWidth) / 2,
          behavior: reduced() ? 'instant' : 'smooth' })
      }, 'filter')
      if(choice==='Chân dung'){
        const frog = node('img', 'portrait-icon')
        frog.alt = ''
        frog.src = './tiny.png'
        button.classList.add('ag-portraits')
        button.title = title
        button.append(frog)
      } else {
        button.append(node('span', '', title))
      }
      filters.append(button)
    }
    draw()
    galleryRefresh = id => {
      if (current === likes) {
        const y = root.scrollTop
        draw()
        root.scrollTop = y
      } else {
        const entry = entries.find(([p]) => p.id === id)
        if (entry) mark(entry[2], id)
      }
    }
    cleanup = () => {
      resize.disconnect()
      observer.disconnect()
      root.remove()
    }
  }

  function open(id, ids = all) {
    if (!byId.has(id)) return
    viewer?.close()
    let order = (ids || all).filter(key => byId.has(key))
    if (!order.includes(id)) order = all
    viewer = showPhoto(ctx, byId, id, order, heartButton, mark, () => { viewer = null })
  }

  function tour(el) {
    dispose()
    cleanup = makeTour(el, ctx, open, () => !!viewer)
  }
  return { gallery, tour, open, dispose }
}

function showPhoto(ctx, byId, start, ids, heartButton, mark, closed) {
  const dialog = node('dialog', 'viewer')
  dialog.setAttribute('aria-label', 'Xem ảnh')
  const stage = node('div', 'stage')
  const counter = node('span', 'counter')
  counter.setAttribute('aria-live', 'polite')
  const toolbar = node('div', 'viewerbar')
  const tools = node('div', 'tools')
  const notice = node('p', 'notice')
  notice.setAttribute('role', 'status')
  const error = control(RefreshCw, 'Tải lại ảnh', () => display(index), 'retry')
  error.append('Tải lại ảnh')
  let index = ids.indexOf(start), seq = 0, playing = false, disposed = false
  let idle, advance, prefetch, singleTap, notification
  let zoom = 1, x = 0, y = 0, displayed = null, loading = true
  const signal = new AbortController()
  const options = { signal: signal.signal }
  const pointers = new Map()
  const photo = () => byId.get(ids[index])
  const fav = heartButton(() => ids[index])
  const prev = control(ChevronLeft, 'Ảnh trước', () => step(-1), 'prev')
  const next = control(ChevronRight, 'Ảnh tiếp theo', () => step(1), 'forward')
  const closeBtn = control(X, 'Đóng', close)
  const show = control(Play, 'Trình chiếu', () => autoplay(!playing))
  const smaller = control(ZoomOut, 'Thu nhỏ', () => applyZoom(zoom / 1.5))
  const bigger = control(ZoomIn, 'Phóng to', () => applyZoom(zoom * 1.5))
  const get = control(Download, 'Tải ảnh WebP chất lượng cao', download)
  const fullscreen = control(Maximize, 'Toàn màn hình', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { message('Trình duyệt này không cho phép mở rộng màn hình.') }
  })
  const fullIcon = () => {
    const active = document.fullscreenElement
    fullscreen.replaceChildren(icon(active ? Minimize : Maximize))
    label(fullscreen, active ? 'Thu nhỏ màn hình' : 'Toàn màn hình')
  }
  const initialFullscreen = !!document.fullscreenElement
  fullIcon()
  document.addEventListener('fullscreenchange', fullIcon, options)
  prev.hidden = next.hidden = show.hidden = ids.length < 2
  toolbar.append(counter, closeBtn)
  tools.append(fav, get, show, smaller, bigger)
  if (document.fullscreenEnabled) tools.append(fullscreen)
  dialog.append(stage, toolbar, prev, next, tools, notice, error)
  document.body.append(dialog)
  dialog.showModal()
  closeBtn.focus({ preventScroll: true })
  dialog.addEventListener('cancel', e => { e.preventDefault(); close() })
  dialog.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') wake() })
  dialog.addEventListener('focusin', wake)
  dialog.addEventListener('click', e => { if (e.target.closest('button')) wake() })

  function close() {
    if (disposed) return
    disposed = true
    seq++
    signal.abort()
    ;[advance, prefetch, idle, singleTap, notification].forEach(clearTimeout)
    if (!initialFullscreen && document.fullscreenElement === document.documentElement) {
      document.exitFullscreen().catch(() => {})
    }
    dialog.close()
    dialog.remove()
    closed()
  }
  function wake() {
    clearTimeout(idle)
    dialog.classList.remove('ag-hide')
    idle = setTimeout(() => {
      if (!dialog.querySelector('button:focus-visible')) dialog.classList.add('ag-hide')
    }, 2900)
  }
  function message(text) {
    notice.textContent = text
    clearTimeout(notification)
    notification = setTimeout(() => { notice.textContent = '' }, 3900)
  }
  async function download() {
    const p = photo()
    autoplay(false)
    get.disabled = true
    get.replaceChildren(icon(LoaderCircle))
    message('Đang tải ảnh WebP chất lượng cao…')
    try {
      const src = await ctx.url(p.id, 'full')
      if (!disposed) {
        const link = node('a')
        link.href = src
        link.download = p.id + '.webp'
        dialog.append(link)
        link.click()
        link.remove()
        message('Đã gửi ảnh WebP đến trình duyệt.')
      }
    } catch {
      message('Chưa tải được ảnh. Chị thử lại sau nhé.')
    } finally {
      get.replaceChildren(icon(Download))
      get.disabled = false
    }
  }
  function startTimer() {
    clearTimeout(advance)
    if (playing && !loading && !document.hidden) advance = setTimeout(() => display(index + 1), 4400)
  }
  function autoplay(value) {
    playing = value && ids.length > 1
    if (playing) reset()
    show.replaceChildren(icon(playing ? Pause : Play))
    label(show, playing ? 'Dừng trình chiếu' : 'Trình chiếu')
    startTimer()
  }
  document.addEventListener('visibilitychange', startTimer, options)
  function step(by) {
    if (ids.length < 2) return
    autoplay(false)
    display(index + by)
    wake()
  }
  async function display(n) {
    index = (n + ids.length) % ids.length
    const p = photo(), current = ++seq
    loading = true
    clearTimeout(prefetch)
    clearTimeout(singleTap)
    clearTimeout(advance)
    error.hidden = true
    pointers.clear()
    stage.replaceChildren()
    displayed = null
    stage.classList.add('ag-loading')
    reset()
    counter.textContent = fmt(index + 1) + ' / ' + fmt(ids.length)
    mark(fav, p.id)
    async function load(size) {
      const image = photoElement(p)
      image.src = await ctx.url(p.id, size)
      if (seq !== current) return
      await image.decode()
      if (seq !== current || (size === 'thumb' && !loading)) return
      stage.replaceChildren(image)
      displayed = image
      paint()
    }
    load('thumb').catch(() => {})
    try {
      await load('full')
      if (seq !== current) return
      requestAnimationFrame(() => {
        if (seq === current && dialog.open && displayed?.isConnected && !document.hidden) ctx.photoView?.()
      })
      if (!economical() && ids.length > 1) {
        prefetch = setTimeout(() => {
          const nextId = ids[(index + 1) % ids.length]
          Promise.resolve(ctx.url(nextId, 'full')).catch(() => {})
        }, 800)
      }
    } catch {
      if (seq !== current) return
      error.hidden = false
      autoplay(false)
    } finally {
      if (seq === current) {
        loading = false
        stage.classList.remove('ag-loading')
        startTimer()
      }
    }
  }

  // Khi phóng to, giữ điểm trên ảnh ngay dưới hai đầu ngón tay.
  function paint() {
    smaller.disabled = zoom <= 1.001
    bigger.disabled = zoom >= 5.999
    stage.classList.toggle('ag-panned', zoom > 1)
    if (!displayed) return
    const w = stage.clientWidth, h = stage.clientHeight
    const r = displayed.naturalWidth / displayed.naturalHeight
    const mx = Math.max(0, (Math.min(w, h * r) * zoom - w) / 2)
    const my = Math.max(0, (Math.min(h, w / r) * zoom - h) / 2)
    x = clamp(x, -mx, mx)
    y = clamp(y, -my, my)
    displayed.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + zoom + ')'
  }
  function reset() {
    zoom = 1
    x = y = 0
    paint()
  }
  function applyZoom(value, px = 0, py = 0, dx = 0, dy = 0) {
    if (playing) autoplay(false)
    const z = clamp(value, 1, 6)
    x = px + dx + (x - px) * z / zoom
    y = py + dy + (y - py) * z / zoom
    zoom = z
    paint()
  }
  window.addEventListener('resize', paint, options)
  function point(e) {
    const bounds = stage.getBoundingClientRect()
    return { x: e.clientX - bounds.left - bounds.width / 2, y: e.clientY - bounds.top - bounds.height / 2 }
  }
  stage.addEventListener('wheel', e => {
    e.preventDefault()
    const p = point(e)
    applyZoom(zoom * Math.exp(-e.deltaY * 0.002), p.x, p.y)
    wake()
  }, {passive: false})
  let origin, lastTap, multi
  function pinch() {
    const [a, b] = pointers.values()
    return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))}
  }
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointers.size >= 2) return
    stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, point(e))
    multi = pointers.size === 2
    if (!multi) origin = point(e)
    clearTimeout(singleTap)
  })
  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return
    const p = point(e), old = pointers.get(e.pointerId)
    const a = pointers.size === 2 ? pinch() : null
    pointers.set(e.pointerId, p)
    if (a) {
      const b = pinch()
      applyZoom(zoom * b.d / a.d, a.x, a.y, b.x - a.x, b.y - a.y)
    } else if (zoom > 1) {
      x += p.x - old.x
      y += p.y - old.y
      paint()
    }
  })
  stage.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); multi = true })
  stage.addEventListener('pointerup', e => {
    if (!pointers.delete(e.pointerId) || multi) return
    const p = point(e), dx = p.x - origin.x, dy = p.y - origin.y
    if (zoom === 1 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      step(dx < 0 ? 1 : -1)
    } else if (Math.hypot(dx, dy) < 10) {
      const now = performance.now()
      if (lastTap && now - lastTap.time < 310 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 38) {
        applyZoom(zoom > 1 ? 1 : 2.5, p.x, p.y)
        lastTap = null
        wake()
      } else {
        lastTap = {...p, time: now}
        singleTap = setTimeout(() => {
          if (dialog.classList.contains('ag-hide')) wake()
          else dialog.classList.add('ag-hide')
        }, 285)
      }
    }
  })
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    e.stopPropagation()
    wake()
    if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'ArrowLeft') step(-1)
    else if (e.key === '+' || e.key === '=') applyZoom(zoom * 1.5)
    else if (e.key === '-') applyZoom(zoom / 1.5)
    else if (e.key === '0') reset()
    else if (e.key === 'Escape') close()
    else return
    e.preventDefault()
  }, { ...options, capture: true })
  display(index)
  wake()
  return {close}
}

function makeTour(el, ctx, open, isOpen) {
  const photos = ctx.photos, total = photos.length
  const at = n => (n % total + total) % total
  const root = node('section', 'tour')
  const intro = node('div', 'tourhead')
  const caption = node('p', 'hint', 'Cuộn hoặc kéo để dạo qua từng bức ảnh')
  const title = node('h1', 'title', 'Floating Memories')
  intro.append(title, caption)
  const sky = node('div', 'sky')
  sky.setAttribute('role', 'group')
  sky.setAttribute('aria-label', 'Những bức ảnh lơ lửng')
  const nav = node('div', 'tourbar')
  const auto = control(Play, 'Tự động', () => play(!playing), 'auto')
  auto.append('Tự động')
  const controls = node('div', 'track')
  const prev = control(ChevronLeft, 'Ảnh trước', () => shift(-1))
  const next = control(ChevronRight, 'Ảnh tiếp theo', () => shift(1))
  const count = node('span', 'counter')
  const range = node('input', 'range')
  range.type = 'range'
  range.min = 1
  range.max = total
  range.setAttribute('aria-label', 'Vị trí trong hành trình')
  const progress = node('div', 'progress')
  progress.append(count, range)
  controls.append(prev, progress, next)
  nav.append(auto, controls, onward(ctx, 'book'))
  root.append(intro, sky, nav)
  el.append(root)

  const visible = new Map()
  let width, height, perspective, mobile, depth
  let aim = 0, position = 0, current, zoomTimer, autoplay, stopFocus
  let playing = false, raf, last, drag, ignoreUntil = 0
  let lookX = 0, lookY = 0, yaw = 0, pitch = 0
  let wheelTime = 0, wheelDelta = 0, wheelLock = 0

  function add(i) {
    const p = photos[at(i)]
    const button = control(null, 'Xem ảnh ' + (at(i) + 1) + ' · ' + (p.alt || cat(p)), e => {
      if (e.detail && performance.now() < ignoreUntil) return
      play(false)
      stopFocus?.()
      open(p.id)
    }, 'print')
    const card = node('div', 'paper')
    const frame = node('div', 'frame')
    frame.classList.add('ag-blank')
    card.style.setProperty('--ag-delay', -(at(i) % 9) + 's')
    if (at(i) % 3 === 0) card.append(node('span', 'tape'))
    if (at(i) % 3 === 1) card.append(node('span', 'clip'))
    card.append(frame)
    if (at(i) % 3 !== 2) {
      const text = node('span', 'scribble')
      text.append(icon(Flower2), cat(p))
      card.append(text)
    }
    button.append(card)
    sky.append(button)
    visible.set(i, {p, button, card, frame})
    renderThumb(ctx, p, frame)
  }
  function focus(i) {
    const entry = visible.get(i)
    if (!entry || economical()) return
    const {frame, p} = entry
    const img = photoElement(p)
    ;(async () => {
      img.src = await ctx.url(p.id, 'full')
      await img.decode()
      if (!frame.isConnected || current !== i) return
      frame.replaceChildren(img)
      frame.classList.remove('ag-error')
      frame.classList.add('ag-ready', 'ag-sharp')
    })().catch(() => {})
  }
  function updateRange() {
    const n = at(Math.round(position)) + 1
    count.textContent = fmt(n) + ' / ' + fmt(total)
    range.value = n
    range.style.setProperty('--ag-amount', 100 * (n - 1) / (total - 1) + '%')
  }

  function render() {
    const center = Math.round(position)
    for (const [i, {button}] of visible) {
      if (Math.abs(i - center) > depth) {
        button.remove()
        visible.delete(i)
      }
    }
    for (let d = 0; d <= depth; d++) {
      if (!visible.has(center + d)) add(center + d)
      if (!visible.has(center - d)) add(center - d)
    }
    if (current !== center) {
      const old = visible.get(current)
      if (old?.frame.classList.contains('ag-sharp')) {
        old.frame.classList.remove('ag-sharp')
        old.frame.classList.add('ag-blank')
        renderThumb(ctx, old.p, old.frame)
      }
      current = center
      stopFocus?.()
      if (!isOpen()) stopFocus = watchFocus(visible.get(center).frame, ctx.photoView)
      updateRange()
      clearTimeout(zoomTimer)
      zoomTimer = setTimeout(() => focus(center), 540)
    }
    // Đặt từng khung theo cung tròn ở chiều sâu riêng, giữ nguyên tỉ lệ ảnh.
    for (const [i, {p, button, card}] of visible) {
      const d = i - position, a = Math.abs(d), r = ratio(p)
      const flat = at(i) % 3 === 2
      const divider = 1 + a * 0.19 + a * a * 0.135
      const spread = mobile ? .74 : width < 970 ? .46 : .403
      const dx = width * spread * Math.tanh(d * .96) * (1 + .055 * a)
      const dy = height * (Math.sin(a * 2.3) * Math.sign(d) * .104 - Math.min(a, 1) * .02)
      const x = dx * divider - yaw * width * (.011 + a * .028)
      const y = dy * divider - pitch * height * (.015 + a * .031)
      const z = perspective * (1 - divider)
      const ry = -Math.sign(d) * Math.min(a, 1) * 20 + yaw * 6
      const rz = (at(i) % 2 === 0 ? -1 : 1) * (1.8 + Math.min(a, 1.4) * 3)
      const w = Math.min(width * (mobile ? .72 : .39), height * .89 / (1 / r + (flat ? .03 : .17)))
      button.style.width = w + 'px'
      card.style.setProperty('--ag-w', w + 'px')
      card.style.setProperty('--ag-r', r)
      button.style.transform = 'translate3d(calc(-50% + ' + x + 'px),calc(-50% + ' + y + 'px),' + z +
        'px) rotateX(' + (-pitch * 5) + 'deg) rotateY(' + ry + 'deg) rotateZ(' + rz + 'deg)'
      button.tabIndex = i === center ? 0 : -1
      button.style.opacity = clamp(depth + .05 - a, 0, 1)
      button.style.pointerEvents = a >= depth ? 'none' : 'auto'
      button.style.zIndex = String(100 - Math.round(a * 10))
    }
  }
  function tick(t) {
    raf = 0
    const blend = reduced() ? 1 : 1 - Math.exp(-clamp((t - last) || 16, 1, 60) / (drag ? 48 : 137))
    last = t
    position += (aim - position) * blend
    yaw += (lookX - yaw) * blend
    pitch += (lookY - pitch) * blend
    if (Math.abs(position - aim) + Math.abs(yaw - lookX) + Math.abs(pitch - lookY) < .001) {
      position = aim
      yaw = lookX
      pitch = lookY
    } else request()
    render()
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(tick)
  }
  function play(value) {
    playing = value
    clearInterval(autoplay)
    auto.replaceChildren(icon(playing ? Pause : Play), playing ? 'Tạm dừng' : 'Tự động')
    auto.setAttribute('aria-pressed', String(playing))
    label(auto, playing ? 'Tạm dừng' : 'Tự động')
    if (playing) autoplay = setInterval(() => {
      if (!document.hidden && !isOpen()) { aim++; request() }
    }, 3800)
  }
  function shift(by) {
    if (playing) play(false)
    aim = Math.round(aim) + by
    request()
  }

  const resize = new ResizeObserver(() => {
    width = sky.clientWidth
    height = sky.clientHeight
    mobile = width < 650 && height > width * .6
    depth = mobile || economical() ? 2 : 3
    perspective = Math.max(width * .83, 520)
    sky.style.perspective = perspective + 'px'
    render()
  })
  resize.observe(sky)
  range.addEventListener('input', () => {
    play(false)
    aim = position = Number(range.value) - 1
    request()
  })
  root.addEventListener('wheel', e => {
    if (e.ctrlKey) return
    e.preventDefault()
    const t = performance.now()
    if (t < wheelLock) return
    if (t - wheelTime > 160) wheelDelta = 0
    wheelTime = t
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    wheelDelta += delta * (e.deltaMode ? 25 : 1)
    if (Math.abs(wheelDelta) > 44) {
      shift(Math.sign(wheelDelta))
      wheelDelta = 0
      wheelLock = t + 350
    }
  }, {passive: false})
  sky.addEventListener('pointerdown', e => {
    if (e.button !== 0 || drag) return
    drag = { x: e.clientX, y: e.clientY, start: position, id: e.pointerId, moved: false }
  })
  sky.addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 8) return
      if (!drag.moved) {
        play(false)
        drag.moved = true
        sky.setPointerCapture(e.pointerId)
      }
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy
      aim = drag.start - delta / clamp(width * .32, 146, 320)
      lookX = reduced() ? 0 : clamp(dx / 100, -1.8, 1.8)
      lookY = reduced() ? 0 : clamp(dy / 140, -1.4, 1.4)
      request()
    } else if (e.pointerType === 'mouse' && !reduced()) {
      const box = sky.getBoundingClientRect()
      lookX = (e.clientX - box.left) / width * 2 - 1
      lookY = (e.clientY - box.top) / height * 2 - 1
      request()
    }
  })
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return
    if (drag.moved) {
      const displacement = aim - drag.start
      aim = Math.abs(displacement) > .23 && Math.abs(displacement) < 1
        ? Math.round(drag.start) + Math.sign(displacement) : Math.round(aim)
      ignoreUntil = performance.now() + 240
    }
    drag = null
    lookX = lookY = 0
    request()
  }
  sky.addEventListener('pointerup', release)
  sky.addEventListener('pointercancel', release)
  sky.addEventListener('pointerleave', e => {
    if (drag && !drag.moved) release(e)
    if (!drag) { lookX = lookY = 0; request() }
  })
  function keys(e) {
    if (isOpen() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,textarea,select')) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') shift(1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') shift(-1)
    else return
    e.preventDefault()
  }
  window.addEventListener('keydown', keys)
  return () => {
    window.removeEventListener('keydown', keys)
    resize.disconnect()
    clearInterval(autoplay)
    clearTimeout(zoomTimer)
    stopFocus?.()
    cancelAnimationFrame(raf)
    root.remove()
  }
}
