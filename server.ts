import { createServer, type RequestListener } from 'node:http'
import { createServer as httpsServer } from 'node:https'
import { cameraTls } from './cameraTls'
import { StudioHub } from './studioServer'
import { networkInterfaces, tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { join, extname } from 'node:path'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { WebSocketServer, WebSocket } from 'ws'
import { change, fresh, upgrade } from './game'
import type { Room } from './types'
import { angle, highlight } from './highlights'

const port = Number(process.env.PORT || 3000)
const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal)
  .map((i) => i!.address)
const hosts = ['localhost', '127.0.0.1', ...addresses].map((h) => h + ':' + port)
const key = () => randomBytes(18).toString('base64url')
const tokens = { control: key(), guest: key(), camera: key() }
const securePort = Number(process.env.CAMERA_PORT || port + 443)
let cameraPort: number | undefined
let localCert = false
let publicRoot: Buffer | undefined
const hub = new StudioHub(
  () => {
    for (const [ws, role] of peers)
      if (role !== 'guest' && ws.readyState === WebSocket.OPEN)
        ws.send(JSON.stringify({ studio: hub.state, receiver: hub.receiver === ws }))
  },
  () => room,
  (at) => {
    const clip = room?.clips.find((c) => c.camera && c.at === at)
    if (!room || !clip || room.replay) return
    room = { ...room, replay: { id: clip.id, at: Date.now(), slow: true, finish: at } }
    broadcast()
  },
)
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
    else if (ws.readyState === WebSocket.OPEN && peers.get(ws) !== 'camera') ws.send(snapshot)
  }
}

const serve: RequestListener = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  )
  const path = req.url?.split('?')[0] ?? ''
  const fail = (status: number, msg = '') => res.writeHead(status).end(msg)
  if (!hosts.includes(req.headers.host || '')) return void fail(403)
  try {
    if (path === '/Natal.cer' && publicRoot && req.method === 'GET') {
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') ||
        !hosts.slice(0, 2).includes(req.headers.host || '')
      )
        return void fail(403)
      res.writeHead(200, {
        'Content-Type': 'application/pkix-cert',
        'Content-Disposition': 'attachment; filename="Natal.cer"',
      })
      res.end(publicRoot)
      return
    }
    if (path === '/angle' && req.method === 'POST') {
      const key = req.headers.authorization?.slice(7) || ''
      const ticket = hub.tickets.get(key)
      if (!ticket || !room || req.headers.origin !== 'http://' + req.headers.host) return void fail(403)
      hub.tickets.delete(key)
      let dir: string | undefined,
        success = false
      const version = generation
      try {
        const seconds = Number(req.headers['x-seconds'])
        if (!(seconds > 0 && seconds < 60 && Number(req.headers['content-length']) < 20000000))
          return void fail(400)
        dir = await mkdtemp(join(tmpdir(), 'angle-'))
        await pipeline(req, createWriteStream(join(dir, 'video')))
        const { data, db, peak } = await angle(dir, seconds, ticket.audio)
        if (version !== generation || !hub.isSaving(ticket.at)) return void fail(409)
        const id = randomBytes(18).toString('base64url')
        clips.set(id, data)
        room = {
          ...room,
          clips: [
            {
              id,
              db,
              peak,
              game: ticket.game,
              at: ticket.at,
              camera: ticket.id,
              name: ticket.name,
              audio: ticket.audio,
            },
            ...room.clips,
          ].slice(0, 12),
        }
        success = true
        broadcast()
        res.end('OK')
      } catch {
        fail(422)
      } finally {
        hub.finish(ticket.at, success)
        if (dir) await rm(dir, { recursive: true, force: true })
      }
      return
    }
    if (path === '/video' && req.method === 'POST') {
      const token = req.headers.authorization?.slice(7)
      if (
        !room ||
        ![tokens.guest, tokens.control].includes(token || '') ||
        req.headers.origin !== 'http://' + req.headers.host
      )
        return void fail(403, 'Volta a ligar à sala.')
      if (processing >= 2)
        return void fail(429, 'Há dois vídeos em análise. Tenta novamente daqui a pouco.')
      if (!(Number(req.headers['content-length']) <= limit))
        return void fail(413, 'Escolhe um vídeo até 150 MB.')
      const game = room.games.find((g) => g.id === room?.round?.game)?.name || 'Natal em Família'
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
const sockets = new WebSocketServer({ noServer: true, path: '/sala', maxPayload: 4 * 1024 * 1024 })
function attach(listener: ReturnType<typeof createServer> | ReturnType<typeof httpsServer>) {
  listener.on('upgrade', (req, socket, head) => {
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws, req))
  })
}
attach(server)
try {
  const tls = cameraTls(addresses, process.env.CERT_DIR)
  const { key, cert, local } = tls
  if ('root' in tls) publicRoot = tls.root as Buffer
  localCert = local
  const secure = httpsServer({ key, cert }, serve)
  attach(secure)
  secure.on('error', (err) => console.warn('HTTPS indisponível', err.message))
  secure.listen(securePort, '0.0.0.0', () => {
    hosts.push(...['localhost', '127.0.0.1', ...addresses].map((h) => h + ':' + securePort))
    cameraPort = securePort
    console.log('Dashcams HTTPS na porta ' + cameraPort)
  })
} catch (err) {
  console.warn('Não foi possível preparar o HTTPS das câmaras.', (err as Error).message)
}
sockets.on('connection', (ws, req) => {
  const host = req.headers.host || ''
  const secure = 'encrypted' in req.socket && req.socket.encrypted
  if (!hosts.includes(host) || req.headers.origin !== (secure ? 'https://' : 'http://') + host)
    return ws.close(4003)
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
    if (hub.receiver === ws) {
      hub.setScreen([...screens].at(-1))
      if (room?.replay?.finish) room = { ...room, replay: undefined }
    }
    hub.remove(ws)
    if (peers.delete(ws)) broadcast()
  })
  ws.on('message', (raw) => {
    try {
      const a = JSON.parse(raw.toString())
      const role = peers.get(ws)
      if (!role) {
        if (a.type !== 'join') return ws.close(4003)
        const mode = secure
          ? a.token === tokens.camera
            ? 'camera'
            : null
          : local && !a.token
            ? 'tv'
            : a.token === tokens.control
              ? 'control'
              : a.token === tokens.guest
                ? 'guest'
                : null
        if (!mode) return ws.close(4003)
        if (!room && mode === 'tv')
          room = upgrade({
            ...fresh(),
            catalog: undefined,
            ...a.saved,
            clips: [],
            view: 'home',
            replay: undefined,
            cheer: undefined,
          })
        clearTimeout(timeout)

        peers.set(ws, mode)
        ws.send(
          JSON.stringify({
            role: mode,
            ...(mode === 'tv' ? { tokens, addresses, port, cameraPort, localCert } : {}),
          }),
        )
        if (mode === 'tv' && a.screen && a.canReceive) {
          screens.add(ws)
          hub.setScreen(ws)
        } else if (mode !== 'guest') ws.send(JSON.stringify({ studio: hub.state, receiver: false }))
        broadcast()
        return
      }
      if (hub.handle(ws, role, a)) return
      if (
        !room ||
        (role === 'guest' && !['photo', 'cheer'].includes(a.type)) ||
        (role !== 'tv' && a.type === 'reset')
      )
        return
      if (a.type === 'photo' && a.photo !== undefined && typeof a.photo !== 'string') return
      if (a.type === 'reset') {
        generation++
        hub.reset()
      }
      const next = change(room, a)
      if (next !== room) {
        room = next
        if (a.type === 'done' && next.round?.duel?.started === null) hub.duelEnded()
        if (
          ['start', 'cancel', 'discard', 'award', 'view', 'select', 'replay', 'closeReplay'].includes(
            a.type,
          )
        )
          hub.cancelFinish()
        if (
          ['view', 'award', 'discard', 'save', 'select', 'draw'].includes(a.type) &&
          !(hub.state.layout === 'split' && ['save', 'draw'].includes(a.type)) &&
          hub.state.layout !== 'off'
        ) {
          hub.state.layout = 'off'
          hub.sync()
        }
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
