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
  private batches = new Map<
    number,
    { remaining: number; saved: number; timeout: ReturnType<typeof setTimeout> }
  >()
  private finishTimer?: ReturnType<typeof setTimeout>
  private finishAt?: number
  constructor(
    private update: () => void,
    private current: () => Room | undefined,
    private showFinish?: (at: number) => void,
  ) {}
  sync() {
    this.state.saving = [...this.batches.values()].reduce((total, batch) => total + batch.remaining, 0)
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
    this.cancelFinish()
    this.receiver = ws
    this.state.screen = !!ws
    this.state.audioReady = false
    this.state.soundTest = undefined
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
    this.cancelFinish()
    for (const batch of this.batches.values()) clearTimeout(batch.timeout)
    this.batches.clear()
    this.state = { ...emptyStudio, screen: !!this.receiver, audioReady: this.state.audioReady }
    this.sync()
  }
  cancelFinish() {
    if (!this.state.preparing) return
    clearTimeout(this.finishTimer)
    this.finishAt = undefined
    this.state.preparing = false
    this.sync()
  }
  duelEnded() {
    if (!this.state.autoFinish || !this.receiver || !this.state.cameras.some((c) => c.ready)) return
    clearTimeout(this.pending)
    this.pending = undefined
    this.state.preparing = true
    // Include a little of the celebration and allow for the incoming video delay.
    this.finishTimer = setTimeout(() => {
      if (!this.capture(true)) this.cancelFinish()
    }, 800)
    this.sync()
  }
  isSaving(at: number) {
    return this.batches.has(at)
  }
  capture(finish = false) {
    const now = Math.max(Date.now(), this.lastCapture + 1),
      room = this.current()
    // A peak or a manual save may still be encoding when the duel ends.
    if (
      !room ||
      !this.receiver ||
      this.batches.size >= 2 ||
      (!finish && (this.state.preparing || this.state.saving))
    )
      return false
    const active = this.state.cameras.filter((c) => c.ready)
    if (!active.length) return false
    if (finish) this.finishAt = now
    clearTimeout(this.pending)
    this.pending = undefined
    this.lastCapture = now
    this.batches.set(now, {
      remaining: active.length,
      saved: 0,
      timeout: setTimeout(() => this.complete(now), finish ? 15000 : 90000),
    })
    this.state.notice = 'A guardar os últimos 15 segundos…'
    for (const c of active) {
      const key = randomBytes(24).toString('base64url')
      const game = room.games.find((g) => g.id === room.round?.game)?.name || 'Natal em Família'
      this.tickets.set(key, { id: c.id, name: c.name, at: now, game, audio: c.audio })
      tell(this.receiver, { type: 'saveAngle', ticket: key, id: c.id, at: now })
    }
    this.sync()
    return true
  }
  finish(at: number, success: boolean) {
    const batch = this.batches.get(at)
    if (!batch) return
    if (success) batch.saved++
    if (--batch.remaining === 0) this.complete(at)
    else this.sync()
  }
  private complete(at: number) {
    const batch = this.batches.get(at)
    if (!batch) return
    clearTimeout(batch.timeout)
    this.batches.delete(at)
    for (const [key, ticket] of this.tickets) if (ticket.at === at) this.tickets.delete(key)
    if (at === this.lastCapture)
      this.state.notice = batch.saved
        ? 'Replay guardado · ' + batch.saved + (batch.saved === 1 ? ' ângulo' : ' ângulos')
        : 'Não foi possível guardar. Aguarda alguns segundos e verifica o FFmpeg.'
    if (at === this.finishAt) {
      this.finishAt = undefined
      this.state.preparing = false
      if (batch.saved) this.showFinish?.(at)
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
        !this.state.preparing &&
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
      case 'audioReady':
        if (ws === this.receiver) {
          this.state.audioReady = a.ready === true
          this.sync()
        }
        break
      case 'testSound':
        if (this.receiver) {
          this.state.soundTest = Date.now()
          this.sync()
        }
        break
      case 'layout':
        if (!['off', 'invite', 'grid', 'pair', 'rotate', 'split', 'single'].includes(a.layout)) break
        if (a.layout !== 'off' && a.layout !== 'invite' && !this.sources.size) break
        if (a.focus && source(a.focus)) this.state.focus = a.focus
        this.state.layout = a.layout
        this.sync()
        break
      case 'autoFinish':
        this.state.autoFinish = a.on === true
        if (!this.state.autoFinish) this.cancelFinish()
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
