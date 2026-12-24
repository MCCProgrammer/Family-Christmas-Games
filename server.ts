import { createServer, type RequestListener } from 'node:http'
import { networkInterfaces, tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { join, extname } from 'node:path'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { WebSocketServer, WebSocket } from 'ws'
import { change, gameOf, load } from './game'
import { current } from './program'
import type { Room, Speaker } from './types'
import { highlight } from './highlights'

const port = Number(process.env.PORT || 3000)
const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal)
  .map((i) => i!.address)
const hosts = ['localhost', '127.0.0.1', ...addresses].map((h) => h + ':' + port)
const key = () => randomBytes(18).toString('base64url')
const tokens = { control: key() }
let speaker: Speaker = {}
// The last TV tab opened is the one that plays the sound.
let receiver: WebSocket | undefined
function tellSpeaker() {
  for (const ws of peers.keys())
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ speaker, receiver: receiver === ws }))
}
function setReceiver(ws?: WebSocket) {
  receiver = ws
  speaker = { audioReady: false }
  tellSpeaker()
}
let room: Room | undefined
const peers = new Map<WebSocket, string>()
const screens = new Set<WebSocket>()
// Connections disappear without a close frame when a phone leaves Wi-Fi.
const awaitingPong = new Set<WebSocket>()
const clips = new Map<string, Buffer>()
let processing = 0
let generation = 0
const limit = 150 * 1024 * 1024
const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
}

function broadcast() {
  const current = new Set(room?.clips.map((c) => c.id))
  for (const id of clips.keys()) if (!current.has(id)) clips.delete(id)
  const connected = [...peers.values()].filter((r) => r !== 'tv').length
  const snapshot = JSON.stringify({ room, connected, screen: screens.size > 0, now: Date.now() })
  for (const ws of peers.keys()) {
    if (ws.bufferedAmount > 4 * 1024 * 1024) ws.terminate()
    else if (ws.readyState === WebSocket.OPEN) ws.send(snapshot)
  }
}

const serve: RequestListener = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' ws:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  )
  const path = req.url?.split('?')[0] ?? ''
  const fail = (status: number, msg = '') => res.writeHead(status).end(msg)
  if (!hosts.includes(req.headers.host || '')) return void fail(403)
  try {
    if (path === '/video' && req.method === 'POST') {
      const token = req.headers.authorization?.slice(7)
      if (!room || token !== tokens.control || req.headers.origin !== 'http://' + req.headers.host)
        return void fail(403, 'Volta a ligar à sala.')
      if (processing >= 2)
        return void fail(429, 'Há dois vídeos em análise. Tenta novamente daqui a pouco.')
      if (!(Number(req.headers['content-length']) <= limit))
        return void fail(413, 'Escolhe um vídeo até 150 MB.')
      const game = gameOf(current(room))?.name || 'Natal em Família'
      const version = generation
      processing++
      let dir: string | undefined
      try {
        dir = await mkdtemp(join(tmpdir(), 'natal-'))
        await pipeline(req, createWriteStream(join(dir, 'video')))
        const { data, db, peak } = await highlight(dir)
        if (generation !== version) return void fail(409, 'A sala foi reiniciada.')
        const id = key()
        clips.set(id, data)
        room = { ...room, clips: [{ id, db, peak, game }, ...room.clips].slice(0, 12) }
        broadcast()
        res.end('Replay pronto!')
      } catch (error) {
        const missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
        fail(
          422,
          missing
            ? 'Instala o FFmpeg no computador.'
            : 'Usa um vídeo com som até 5 minutos (MP4, MOV ou WebM).',
        )
      } finally {
        processing--
        if (dir) await rm(dir, { recursive: true, force: true })
      }
      return
    }
    const clip = path.startsWith('/clips/') && clips.get(path.slice(7))
    if (clip) {
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
      const start = Number(range?.[1] || 0),
        end = Math.min(Number(range?.[2] || clip.length - 1), clip.length - 1)
      if (start > end) return void fail(416)
      if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${clip.length}`)
      res.writeHead(range ? 206 : 200, {
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
      })
      res.end(clip.subarray(start, end + 1))
      return
    }
    if (path !== '/' && !/^\/assets\/[\w.-]+\.(js|css|woff2|svg)$/.test(path)) return void fail(404)
    const file = path === '/' ? 'index.html' : path
    let body: Buffer | string = await readFile(join('dist', file))
    if (path === '/')
      body = body.toString().replace('<head>', '<head><meta name="sala" content="local">')
    res.writeHead(200, { 'Content-Type': types[extname(file)] })
    res.end(body)
  } catch {
    if (!res.headersSent) fail(404)
  }
}

const server = createServer(serve)
const sockets = new WebSocketServer({ noServer: true, path: '/simples', maxPayload: 4 * 1024 * 1024 })
server.on('upgrade', (req, socket, head) => {
  sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws, req))
})
sockets.on('connection', (ws, req) => {
  const host = req.headers.host || ''
  if (!hosts.includes(host) || req.headers.origin !== 'http://' + host) return ws.close(4003)
  const local =
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') &&
    hosts.slice(0, 2).includes(host)
  ws.on('pong', () => awaitingPong.delete(ws))
  const timeout = setTimeout(() => ws.terminate(), 8000)
  ws.on('error', () => ws.terminate())
  ws.on('close', () => {
    clearTimeout(timeout)
    awaitingPong.delete(ws)
    screens.delete(ws)
    if (receiver === ws) setReceiver([...screens].at(-1))
    if (peers.delete(ws)) broadcast()
  })
  ws.on('message', (raw) => {
    try {
      const a = JSON.parse(raw.toString())
      const role = peers.get(ws)
      if (!role) {
        if (a.type !== 'join') return ws.close(4003)
        const mode = local && !a.token ? 'tv' : a.token === tokens.control ? 'control' : null
        if (!mode) return ws.close(4003)
        if (!room && mode === 'tv')
          room = load({
            ...a.saved,
            clips: [],
            view: 'home',
            replay: undefined,
          })
        clearTimeout(timeout)

        peers.set(ws, mode)
        ws.send(
          JSON.stringify({
            role: mode,
            ...(mode === 'tv' ? { tokens, addresses, port } : {}),
          }),
        )
        if (mode === 'tv' && a.screen) {
          screens.add(ws)
          setReceiver(ws)
        } else ws.send(JSON.stringify({ speaker, receiver: false }))
        broadcast()
        return
      }
      if (a.type === 'audioReady' || a.type === 'testSound') {
        if (a.type === 'testSound') speaker = { ...speaker, soundTest: Date.now() }
        else if (ws === receiver) speaker = { ...speaker, audioReady: a.ready === true }
        tellSpeaker()
        return
      }
      if (!room || (role !== 'tv' && a.type === 'reset')) return
      if (a.type === 'photo' && a.photo !== undefined && typeof a.photo !== 'string') return
      if (a.type === 'reset') generation++
      const next = change(room, a)
      if (next !== room) {
        room = next
        broadcast()
      }
    } catch {
      ws.close(4002)
    }
  })
})
setInterval(() => {
  for (const ws of peers.keys()) {
    if (awaitingPong.has(ws)) ws.terminate()
    else if (ws.readyState === WebSocket.OPEN) {
      awaitingPong.add(ws)
      ws.ping()
    }
  }
}, 15000).unref()
server.listen(port, '0.0.0.0', () =>
  console.log(`🎄 Abre http://localhost:${port} no computador da TV. Para terminar, usa Ctrl+C.`),
)
