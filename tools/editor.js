// Mã phiên chỉ tồn tại trong bộ nhớ của thẻ này.
const token = location.hash.slice(1)
history.replaceState(null, '', '/')
const $ = selector => document.querySelector(selector)
const $$ = selector => Array.from(document.querySelectorAll(selector))
const field = name => $('[data-field="' + name + '"]')
const status = $('#status')
const list = value => value.split(/[,\s]+/).filter(Boolean).map(s => s.toUpperCase())
const lines = value => value.split(/\r?\n/).filter(s => s.length)
const lineFields = ['passwords','frog']
const idFields = ['hero','favorite']
const thumbs = new Map()
let state, data, dirty = false, busy = false, dragged = null

function note(text, error = false) {
  status.textContent = text
  status.classList.toggle('error', error)
}
function changed() {
  dirty = true
  note('Chưa lưu thay đổi')
  $('#save').disabled = busy
}
window.addEventListener('beforeunload', event => {
  if (dirty) {event.preventDefault(); event.returnValue = ''}
})
async function request(path, options = {}) {
  const response = await fetch('/api/' + path, {
    ...options, cache:'no-store', credentials:'omit', redirect:'error',
    headers: {Authorization:'Bearer ' + token, ...options.headers}
  })
  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw Error(err.error || 'Không thể liên lạc với trình chỉnh sửa.')
  }
  return response.headers.get('Content-Type')?.startsWith('image/')
    ? URL.createObjectURL(await response.blob()) : response.json()
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue
    const image = entry.target
    observer.unobserve(image)
    const id = image.dataset.id
    if (!thumbs.has(id)) thumbs.set(id,request('thumb/' + id))
    thumbs.get(id).then(url => { image.src = url }).catch(() => {
      image.alt = 'Chưa tải được ' + id
      thumbs.delete(id)
    })
  }
}, {rootMargin:'300px'})

for (const tab of $$('nav button')) tab.onclick = () => {
  if (!data || busy) return
  for (const section of $$('main section')) section.hidden = section.id !== tab.dataset.page
  for (const button of $$('nav button')) button.setAttribute('aria-pressed', String(button === tab))
  window.scrollTo(0,0)
}
function previewLetter() {
  $('#body').textContent = data.letter
  $('#sign').textContent = [data.signature, data.sender].filter(Boolean).join('\n')
}
for (const input of $$('[data-field]')) {
  input.oninput = () => {
    const key = input.dataset.field
    data[key] = lineFields.includes(key) ? lines(input.value)
      : idFields.includes(key) ? list(input.value) : input.value
    if (idFields.includes(key)) roles()
    previewLetter()
    changed()
  }
}
function roles() {
  $('#summary').textContent = data.photos.length + ' ảnh  ·  ' + data.hero.length + ' ảnh chính  ·  ' + data.favorite.length + ' nổi bật'
  for (const input of $$('.roles input')) {
    const id = input.closest('.card').dataset.id
    input.checked = input.name === 'cover' ? id === data.cover : data[input.name].includes(id)
  }
}
function reorder(id, to) {
  const from = data.photos.findIndex(p => p.id === id)
  if (to < 0 || to >= data.photos.length || from < 0 || from === to) return
  const [item] = data.photos.splice(from,1)
  data.photos.splice(to,0,item)
  const grid = $('#grid')
  const moved = grid.children[from]
  const target = grid.children[to]
  if (to > from) target.after(moved)
  else target.before(moved)
  moved.scrollIntoView({block:'nearest'})
  changed()
}
const position = id => data.photos.findIndex(p => p.id === id)
function categories() {
  const choices = [...new Set(data.photos.map(p=>p.category.trim()).filter(Boolean))]
  $('#categories').replaceChildren(...choices.map(c => new Option(c,c)))
}
function grid() {
  observer.disconnect()
  categories()
  const cards = data.photos.map(p => {
    const el = $('#card').content.firstElementChild.cloneNode(true)
    el.dataset.id = p.id
    el.querySelector('strong').textContent = p.id
    const img = el.querySelector('img')
    img.alt = p.id
    img.dataset.id = p.id
    observer.observe(img)
    const category = el.querySelector('input[list]')
    category.value = p.category
    category.oninput = () => { p.category = category.value; changed() }
    category.onchange = categories
    const [prev,next] = el.querySelectorAll('button')
    prev.onclick = () => reorder(p.id,position(p.id)-1)
    next.onclick = () => reorder(p.id,position(p.id)+1)
    for (const input of el.querySelectorAll('.roles input')) {
      input.onchange = () => {
        const key = input.name
        if (key === 'cover') data.cover = p.id
        else {
          data[key] = data[key].filter(id => id !== p.id)
          if (input.checked) data[key].push(p.id)
          field(key).value = data[key].join(', ')
        }
        roles()
        changed()
      }
    }
    el.ondragstart = event => {
      dragged = p.id
      event.dataTransfer.setData('text/plain', p.id)
      event.dataTransfer.effectAllowed = 'move'
    }
    el.ondragover = event => {
      if (!dragged || dragged === p.id) return
      event.preventDefault()
      el.classList.add('target')
    }
    el.ondragleave = () => el.classList.remove('target')
    el.ondragend = () => {
      dragged = null
      $$('.target').forEach(e=>e.classList.remove('target'))
    }
    el.ondrop = event => {
      event.preventDefault()
      if (dragged) reorder(dragged, position(p.id))
      el.classList.remove('target')
      dragged = null
    }
    return el
  })
  $('#grid').replaceChildren(...cards)
  roles()
}
$('#showCover').onclick = () => {
  const cover = $('.roles input[name="cover"]:checked')
  cover?.closest('.card').scrollIntoView({block:'center'})
  cover?.focus({preventScroll:true})
}
function spreads() {
  const pages = data.pages.map((page,i) => {
    const panel = document.createElement('div')
    panel.className = 'panel'
    const title = document.createElement('h3')
    title.textContent = 'Trang ' + (i + 1)
    panel.append(title)
    for (const [j,text] of ['Tên trang','Ghi chú','Mã ảnh (' + (page.length - 2) + ' ảnh)'].entries()) {
      const label = document.createElement('label')
      const input = document.createElement(j === 1 ? 'textarea' : 'input')
      input.value = j === 2 ? page.slice(2).join(', ') : page[j]
      input.oninput = () => {
        if (j === 2) page.splice(2,page.length - 2,...list(input.value))
        else page[j] = input.value
        changed()
      }
      label.append(text,input)
      panel.append(label)
    }
    return panel
  })
  $('#spreads').replaceChildren(...pages)
}
$('#reveal').onclick = () => {
  $('#codes').hidden = !$('#codes').hidden
  $('#reveal').textContent = $('#codes').hidden ? 'Hiện mật khẩu' : 'Ẩn mật khẩu'
}
function track() {
  const file = $('#file').files[0]
  $('#track').textContent = file ? 'Sẽ dùng bài ' + file.name
    : data.music === 'garden.mp3' ? 'Đang chọn nhạc của khu vườn.' : 'Đang chọn nhạc riêng đã lưu.'
}
$('#file').onchange = () => { track(); changed() }
$('#defaultTrack').onclick = () => {
  data.music = 'garden.mp3'
  $('#file').value = ''
  track()
  changed()
}
function paint(payload) {
  state = payload
  data = payload.config
  for (const input of $$('[data-field]')) {
    const key = input.dataset.field
    input.value = lineFields.includes(key) ? data[key].join('\n')
      : idFields.includes(key) ? data[key].join(', ') : data[key] ?? ''
  }
  $('#codes').hidden = true
  $('#reveal').textContent = 'Hiện mật khẩu'
  $('#file').value = ''
  $('#preview').href = payload.preview
  $('#undo').disabled = !payload.backup
  $('#save').disabled = true
  $('main').hidden = false
  dirty = false
  previewLetter()
  grid()
  spreads()
  track()
}
async function commit(restore) {
  if (busy || !data) return
  if (restore && !confirm('Khôi phục bản đã lưu trước đó? Các chỉnh sửa chưa lưu sẽ mất.')) return
  busy = true
  $('main').inert = true
  $('#undo').disabled = $('#save').disabled = true
  note('Đang đóng gói nội dung…')
  try {
    const file = $('#file').files[0]
    if (!restore && file) {
      if (file.size > 30000000 || !/\.mp3$/i.test(file.name)) throw Error('Chọn tệp MP3 tối đa 30 MB.')
      const result = await request('music', {method:'POST',headers:{'Content-Type':'audio/mpeg'},body:file})
      data.music = result.name
    }
    const saved = await request(restore ? 'restore' : 'save', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({revision:state.revision,config:restore ? undefined : data})
    })
    paint(saved)
    note(restore ? 'Đã khôi phục trên máy.' : 'Đã lưu trên máy. Bạn có thể xem thử rồi.')
  } catch(error) {
    note(error.message, true)
  } finally {
    busy = false
    $('main').inert = false
    $('#undo').disabled = !state.backup
    $('#save').disabled = !dirty
  }
}
$('#save').onclick = () => commit(false)
$('#undo').onclick = () => commit(true)
try {
  if (!token) throw Error('Thiếu mã mở sổ.')
  paint(await request('config'))
  note('Chỉ trên máy này')
} catch {
  note('Hãy mở lại đường dẫn riêng trong Terminal.',true)
}
