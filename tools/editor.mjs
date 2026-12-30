// Máy chủ cục bộ. Chạy từ thư mục dự án bằng npm run editor.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { home, read, seal } from './seal.mjs'

const host = '127.0.0.1'
const token = randomBytes(32).toString('base64url')
const auth = Buffer.from('Bearer ' + token)
const contentFile = join(home, 'content.json')
const backupFile = join(home, 'content.previous.json')
const gateFile = resolve('public/vault/gate.json')
const hash = data => createHash('sha256').update(data).digest('hex')
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const revision = () => hash(readFileSync(contentFile))
const listen = server => new Promise(done => server.listen(0, host, done))
const address = server => host + ':' + server.address().port
const origin = server => 'http://' + address(server)
const musicLimit = 30000000
const audioChoices = new Set(['garden.mp3'])
const supportedId = /^[GT][1-9]\d{0,2}$/

function fail(message, status = 400) {
  const err = new Error(message)
  err.status = status
  throw err
}

function json(res, payload, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}
async function receive(req, limit) {
  if (+req.headers['content-length'] > limit) fail('Tệp hoặc nội dung quá lớn.', 413)
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > limit) fail('Tệp hoặc nội dung quá lớn.', 413)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
function atomic(file, data) {
  const staging = file + '.' + randomBytes(7).toString('hex') + '.tmp'
  writeFileSync(staging, data, {mode: 0o600, flag:'wx'})
  renameSync(staging, file)
}
function payload() {
  const config = read('content')
  audioChoices.add(config.music)
  return {
    config, revision: revision(), backup: existsSync(backupFile),
    preview: origin(preview) + '/#' + read('keys').invite
  }
}
function validate(next) {
  const previous = read('content')
  const text = (value, max = 500) => {
    if (typeof value !== 'string' || value.length > max) fail('Một ô đang quá dài hoặc sai định dạng.')
    return value
  }
  const rows = (values, min, max, maxLen) => {
    if (!Array.isArray(values) || values.length < min || values.length > max ||
        values.some(v => !text(v, maxLen).trim())) fail('Kiểm tra số dòng và các ô còn bỏ trống.')
    return values
  }
  const result = structuredClone(previous)
  for (const field of ['recipient','sender','date','title','headline','intro','wish','signature','dedication']) {
    result[field] = text(next[field], 1000)
  }
  result.letter = text(next.letter, 50000)
  result.closing = text(next.closing ?? '', 150)
  if (!result.letter.trim() || !result.title.trim() || !result.headline.trim()) fail('Cần có tiêu đề và nội dung thư.')
  result.frog = rows(next.frog, 1, 100, 500)
  result.passwords = rows(next.passwords, 1, 12, 64)
  if (new Set(result.passwords).size !== result.passwords.length) fail('Mỗi mật khẩu chỉ nhập một lần.')
  const pool = new Map(previous.photos.map(p => [p.id,p]))
  const ids = (values, min, max) => {
    rows(values, min, max, 8)
    if (new Set(values).size !== values.length || values.some(id => !pool.has(id))) fail('Mã ảnh bị lặp hoặc không có trong thư viện.')
    return values
  }
  result.cover = ids([next.cover], 1, 1)[0]
  const letterPhoto = text(next.letterPhoto ?? '').trim().toUpperCase()
  result.letterPhoto = letterPhoto ? ids([letterPhoto], 1, 1)[0] : ''
  result.hero = ids(next.hero, 12, 20)
  result.favorite = ids(next.favorite, 2, pool.size)
  if (!Array.isArray(next.photos) || next.photos.length !== pool.size) fail('Kiểm tra số ảnh trong thư viện.')
  ids(next.photos.map(p => p.id), pool.size, pool.size)
  result.photos = next.photos.map(p => {
    const category = text(p.category, 60).trim()
    if (!category) fail('Cần nhập danh mục cho từng ảnh.')
    return { ...pool.get(p.id), category, alt: text(p.alt, 256) }
  })
  result.pages = previous.pages.map((page, i) => {
    const [title, note, ...selected] = next.pages[i]
    return [text(title, 150), text(note, 500), ...ids(selected, page.length - 2, page.length - 2)]
  })
  if (!audioChoices.has(next.music)) fail('Chọn lại bài nhạc trong thư mục riêng.')
  result.music = next.music
  return result
}

function save(config) {
  const old = readFileSync(contentFile)
  const gate = existsSync(gateFile) ? readFileSync(gateFile) : null
  try {
    seal(config)
    atomic(backupFile, old)
    atomic(contentFile, JSON.stringify(config, null, 2) + '\n')
  } catch {
    if (gate) atomic(gateFile, gate)
    fail('Không thể đóng gói. Kiểm tra số ảnh, khóa riêng, nhạc và quyền ghi tệp.', 500)
  }
}

async function api(req, res, uri) {
  const proof = Buffer.from(req.headers.authorization || '')
  const source = req.headers.origin, site = req.headers['sec-fetch-site']
  if ((site && site !== 'same-origin') ||
      (source ? source !== origin(editor) : site !== 'same-origin' || req.method !== 'GET') ||
      proof.length !== auth.length || !timingSafeEqual(proof, auth)) fail('Phiên chỉnh sửa không hợp lệ.', 403)
  if (req.method === 'GET') {
    if (uri === '/api/config') return json(res, payload())
    const id = uri.slice('/api/thumb/'.length)
    if (uri.startsWith('/api/thumb/') && supportedId.test(id) && read('content').photos.some(p => p.id === id)) {
      const data = readFileSync(join(home, 'thumb', id + '.webp'))
      res.writeHead(200, {'Content-Type': 'image/webp'})
      return res.end(data)
    }
  }
  if (req.method === 'POST' && uri === '/api/music') {
    if (req.headers['content-type'] !== 'audio/mpeg') fail('Chỉ nhận tệp MP3.', 415)
    const bytes = await receive(req, musicLimit)
    if (bytes.length < 64 || (bytes.toString('ascii', 0, 3) !== 'ID3' &&
        !(bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) fail('Không đọc được âm thanh MP3.')
    const name = 'theme-' + hash(bytes).slice(0, 24) + '.mp3'
    if (!existsSync(join(home,name))) atomic(join(home,name), bytes)
    audioChoices.add(name)
    return json(res, {name})
  }
  if (req.method === 'POST' && (uri === '/api/save' || uri === '/api/restore')) {
    if (req.headers['content-type'] !== 'application/json') fail('Cần nội dung JSON.', 415)
    const data = JSON.parse((await receive(req, 1024 * 1024)).toString('utf8'))
    if (data.revision !== revision()) fail('Một cửa sổ khác vừa lưu. Mở lại bằng đường dẫn trong Terminal để xem bản mới.', 409)
    if (uri === '/api/restore' && !existsSync(backupFile)) fail('Chưa có bản trước để khôi phục.')
    const config = uri === '/api/restore' ? readJson(backupFile) : validate(data.config)
    save(config)
    return json(res, payload())
  }
  fail('Không tìm thấy.', 404)
}

const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.json':'application/json',
  '.webp':'image/webp', '.png':'image/png', '.jpeg':'image/jpeg', '.jpg':'image/jpeg',
  '.svg':'image/svg+xml', '.ico':'image/x-icon', '.mp3':'audio/mpeg', '.woff2':'font/woff2'
}
function serve(req, res, path) {
  if (!existsSync(path) || !statSync(path).isFile()) fail('Không tìm thấy tệp.', 404)
  const size = statSync(path).size
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(size - 1, Number(range[2])) : size - 1
  if (start > end) fail('Vùng dữ liệu không hợp lệ.', 416)
  res.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream')
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('Content-Length', end - start + 1)
  if (range) {
    res.statusCode = 206
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  }
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(path, {start,end})
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}

function localServer(handler) {
  const server = createServer(async (req,res) => {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    try {
      if (req.headers.host !== address(server)) fail('Host không hợp lệ.', 403)
      if (!/^\/[\w./-]*$/.test(req.url) || req.url.includes('..') || req.url.includes('//')) fail('Đường dẫn không hợp lệ.')
      await handler(req,res,req.url)
    } catch (err) {
      if (res.headersSent) return res.destroy()
      json(res, {error:err.status ? err.message : 'Không đọc được dữ liệu riêng. Kiểm tra thư mục private-garden.'}, err.status || 500)
    }
  })
  return server
}

// Một cổng độc lập cho bản xem trước. Cổng này chỉ có giao diện và dữ liệu đã mã hóa.
const preview = localServer((req,res,uri) => {
  if (!['GET','HEAD'].includes(req.method)) fail('Không hỗ trợ.', 405)
  const path = uri === '/' ? '/index.html' : uri
  return serve(req, res, path.startsWith('/vault/') ? 'public' + path : 'dist' + path)
})
const editor = localServer((req,res,uri) => {
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'")
  if (req.method === 'GET' && ['/lora-latin.woff2','/lora-vietnamese.woff2'].includes(uri)) return serve(req,res,'node_modules/@fontsource-variable/lora/files'+uri.replace('.woff2','-wght-normal.woff2'))
  if (uri.startsWith('/api/')) return api(req,res,uri)
  if (req.method === 'GET' && ['/', '/editor.css', '/editor.js'].includes(uri)) {
    return serve(req,res,uri === '/' ? 'tools/editor.html' : 'tools' + uri)
  }
  fail('Không tìm thấy.', 404)
})
try {
  read('content')
  read('keys')
  if (!existsSync('dist/index.html')) {
    const {build} = await import('vite')
    await build({logLevel:'silent'})
  }
  await listen(preview)
  await listen(editor)
  console.log('Chỉ mở trên máy này. Đóng bằng Ctrl+C. Không chia sẻ đường dẫn chỉnh sửa.')
  const link = origin(editor) + '/#' + token
  console.log(link)
  if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
    const app = spawn('rundll32.exe', ['url.dll,FileProtocolHandler',link],
      {stdio:'ignore', windowsHide:true, shell:false, detached:true})
    app.on('error', () => console.log('Mở đường dẫn ở trên trong trình duyệt.'))
    app.unref()
  }
} catch {
  console.error('Không thể mở trình chỉnh sửa. Kiểm tra thư mục private-garden và chạy npm run build trước.')
  editor.close()
  preview.close()
  process.exitCode = 1
}

