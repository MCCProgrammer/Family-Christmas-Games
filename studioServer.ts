import { randomBytes } from 'node:crypto'
import { WebSocket } from 'ws'
import {
  emptyStudio,
  type Camera,
  type Studio,
  type StudioCommand,
  type StudioEvent,
  type Room,
} from './types'

type Ticket = { id: number; at: number; game: string; name: string; audio: boolean }
function tell(ws: WebSocket | undefined, event: StudioEvent) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ event }))
}

export class StudioHub {
  state: Studio = { ...emptyStudio }
  receiver?: WebSocket
  sources = new Map<WebSocket, Camera>()
  tickets = new Map<string, Ticket>()
  lastCapture = 0
  pending?: ReturnType<typeof setTimeout>
  shotTimer?: ReturnType<typeof setTimeout>
  watchdog?: ReturnType<typeof setTimeout>
  successes = 0
  constructor(
    private update: () => void,
    private current: () => Room | undefined,
  ) {}
  sync() {
    this.state.cameras = [...this.sources.values()].sort((a, b) => a.id - b.id)
    if (!this.state.cameras.length) {
      if (this.state.layout !== 'invite') this.state.layout = 'off'
      this.state.auto = false
    }
    if (!this.state.cameras.some((c) => c.id === this.state.focus))
      this.state.focus = this.state.cameras[0]?.id || 0
    this.update()
  }
  setScreen(ws?: WebSocket) {
    if (this.receiver === ws) return
    this.receiver = ws
    this.state.screen = !!ws
    for (const [phone, c] of this.sources) {
      c.ready = false
      tell(phone, ws ? { type: 'source', id: c.id } : { type: 'offline' })
    }
    this.sync()
  }
  remove(ws: WebSocket) {
    const removed = this.sources.get(ws)
    if (!this.sources.delete(ws)) return
    if (!this.sources.size) {
      clearTimeout(this.pending)
      this.pending = undefined
    }
    if (removed?.id === this.state.shot?.camera) this.state.shot = undefined
    this.sync()
  }
  reset() {
    for (const phone of this.sources.keys()) tell(phone, { type: 'released' })
    this.sources.clear()
    this.tickets.clear()
    clearTimeout(this.pending)
    this.pending = undefined
    clearTimeout(this.shotTimer)
    clearTimeout(this.watchdog)
    this.state = { ...emptyStudio, screen: !!this.receiver }
    this.sync()
  }
  capture() {
    const now = Date.now(),
      room = this.current()
    if (!room || this.state.saving || !this.receiver) return
    const active = this.state.cameras.filter((c) => c.ready)
    if (!active.length) return
    clearTimeout(this.pending)
    this.pending = undefined
    this.lastCapture = now
    this.successes = 0
    this.state.saving = active.length
    this.state.notice = 'A guardar os últimos 15 segundos…'
    for (const c of active) {
      const key = randomBytes(24).toString('base64url')
      const game = room.games.find((g) => g.id === room.round?.game)?.name || 'Natal em Família'
      this.tickets.set(key, { id: c.id, name: c.name, at: now, game, audio: c.audio })
      tell(this.receiver, { type: 'saveAngle', ticket: key, id: c.id, at: now })
    }
    this.watchdog = setTimeout(() => {
      this.tickets.clear()
      this.state.saving = 0
      this.state.notice = 'Tempo esgotado. Verifica as câmaras e o FFmpeg.'
      this.sync()
    }, 90000)
    this.sync()
  }
  finish(at: number, success: boolean) {
    if (at !== this.lastCapture || !this.state.saving) return
    if (success) this.successes++
    if (--this.state.saving === 0) {
      clearTimeout(this.watchdog)
      this.state.notice = this.successes
        ? 'Replay guardado · ' + this.successes + (this.successes === 1 ? ' ângulo' : ' ângulos')
        : 'Não foi possível guardar. Aguarda alguns segundos e verifica o FFmpeg.'
    }
    this.sync()
  }
  handle(ws: WebSocket, role: string, a: StudioCommand) {
    const camera = this.sources.get(ws)
    const source = (id: number) => [...this.sources].find(([, c]) => c.id === id)
    if (a.type === 'register' && role === 'camera' && !camera) {
      const id = [1, 2, 3, 4].find((n) => !source(n))
      if (!id) {
        tell(ws, { type: 'error', message: 'Já há quatro câmaras. Liberta uma no comando.' })
        return true
      }
      const name = typeof a.name === 'string' ? a.name.trim().slice(0, 22) : ''
      this.sources.set(ws, { id, name, ready: false, audio: a.audio === true })
      this.state.notice = undefined
      this.sync()
      tell(ws, { type: 'source', id })
      return true
    }
    if (a.type === 'leaveCamera') {
      this.remove(ws)
      return true
    }
    if (a.type === 'signal') {
      const d = a.description
      if (typeof d?.sdp !== 'string' || d.sdp.length > 100000) return true
      if (camera && camera.id === a.id && d.type === 'offer')
        tell(this.receiver, { type: 'signal', id: a.id, description: d })
      if (ws === this.receiver && d.type === 'answer')
        tell(source(a.id)?.[0], { type: 'signal', id: a.id, description: d })
      return true
    }
    if (a.type === 'ready' || a.type === 'retry') {
      const found = source(a.id)
      if (!found || (ws !== this.receiver && ws !== found[0])) return true
      if (a.type === 'retry') {
        found[1].ready = false
        if (this.receiver) tell(found[0], { type: 'source', id: a.id })
      } else if (ws === this.receiver) found[1].ready = true
      this.sync()
      return true
    }
    if (a.type === 'loud') {
      if (
        camera?.audio &&
        camera.ready &&
        this.state.auto &&
        !this.pending &&
        !this.current()?.replay &&
        Date.now() - this.lastCapture > 25000
      ) {
        this.pending = setTimeout(() => {
          this.pending = undefined
          if (this.state.auto && !this.current()?.replay) this.capture()
        }, 3000)
      }
      return true
    }
    if (role !== 'control' && role !== 'tv') return role === 'camera'
    switch (a.type) {
      case 'layout':
        if (!['off', 'invite', 'grid', 'pair', 'rotate', 'single'].includes(a.layout)) break
        if (a.layout !== 'off' && a.layout !== 'invite' && !this.sources.size) break
        if (a.focus && source(a.focus)) this.state.focus = a.focus
        this.state.layout = a.layout
        this.sync()
        break
      case 'auto':
        this.state.auto = a.on === true && this.state.cameras.some((c) => c.audio && c.ready)
        this.sync()
        break
      case 'capture':
        this.capture()
        break
      case 'release': {
        const found = source(a.id)
        if (found) {
          tell(found[0], { type: 'released' })
          this.remove(found[0])
        }
        break
      }
      case 'takePhoto':
        if (!source(a.camera)?.[1].ready || !this.current()?.teams.some((t) => t.id === a.team)) break
        clearTimeout(this.shotTimer)
        this.state.shot = { camera: a.camera, team: a.team, at: Date.now() + 3200 }
        this.shotTimer = setTimeout(() => {
          this.state.shot = undefined
          this.sync()
        }, 4200)
        this.sync()
        break
      default:
        return false
    }
    return true
  }
}
