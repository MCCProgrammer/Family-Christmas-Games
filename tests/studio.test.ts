import test from 'node:test'
import assert from 'node:assert/strict'
import type { WebSocket } from 'ws'
import { StudioHub } from '../studioServer'
import { fresh } from '../game'
import type { StudioEvent } from '../types'

function client() {
  const messages: StudioEvent[] = []
  const ws = {
    readyState: 1,
    send: (raw: string) => messages.push(JSON.parse(raw).event),
  } as unknown as WebSocket
  return { ws, messages }
}

test('só o ecrã da TV recebe ofertas e cada dashcam recebe a sua resposta', () => {
  const hub = new StudioHub(() => {}, fresh)
  const tv = client(),
    camera = client(),
    guest = client(),
    control = client()
  hub.setScreen(tv.ws)
  hub.handle(guest.ws, 'guest', { type: 'register', name: '', audio: false })
  assert.equal(hub.state.cameras.length, 0)
  hub.handle(camera.ws, 'camera', { type: 'register', name: 'Entrada', audio: false })
  hub.handle(camera.ws, 'camera', {
    type: 'signal',
    id: 1,
    description: { type: 'offer', sdp: 'offer' },
  })
  assert.equal(tv.messages.at(-1)?.type, 'signal')
  assert.equal(guest.messages.length, 0)
  hub.handle(control.ws, 'control', {
    type: 'signal',
    id: 1,
    description: { type: 'answer', sdp: 'wrong' },
  })
  assert.equal(camera.messages.length, 1)
  hub.handle(tv.ws, 'tv', { type: 'signal', id: 1, description: { type: 'answer', sdp: 'answer' } })
  assert.equal(camera.messages[1].type, 'signal')
  hub.handle(camera.ws, 'camera', { type: 'layout', layout: 'grid' })
  assert.equal(hub.state.layout, 'off')
  hub.handle(control.ws, 'control', { type: 'layout', layout: 'grid' })
  assert.equal(hub.state.layout, 'grid')
  hub.handle(control.ws, 'control', { type: 'release', id: 1 })
  assert.equal(camera.messages.at(-1)?.type, 'released')
  assert.equal(hub.state.cameras.length, 0)
  assert.equal(hub.state.layout, 'off')
})
test('um pico guarda um só conjunto de ângulos após três segundos', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100000 })
  const hub = new StudioHub(() => {}, fresh)
  const tv = client(),
    camera = client(),
    control = client(),
    second = client()
  hub.setScreen(tv.ws)
  for (const [i, c] of [camera, second].entries()) {
    hub.handle(c.ws, 'camera', { type: 'register', name: '', audio: i === 0 })
    hub.handle(tv.ws, 'tv', { type: 'ready', id: i + 1 })
  }
  hub.handle(camera.ws, 'camera', { type: 'loud' })
  assert.equal(hub.pending, undefined)
  hub.handle(control.ws, 'control', { type: 'auto', on: true })
  hub.handle(second.ws, 'camera', { type: 'loud' })
  assert.equal(hub.pending, undefined)
  for (let i = 0; i < 5; i++) hub.handle(camera.ws, 'camera', { type: 'loud' })
  t.mock.timers.tick(2999)
  assert.equal(tv.messages.length, 0)
  t.mock.timers.tick(1)
  assert.equal(tv.messages.length, 2)
  assert.equal(hub.state.saving, 2)
  for (let i = 0; i < 2; i++) hub.finish(hub.lastCapture, true)
  hub.handle(camera.ws, 'camera', { type: 'loud' })
  t.mock.timers.tick(5000)
  assert.equal(tv.messages.length, 2)
  hub.reset()
  assert.equal(hub.tickets.size, 0)
})

test('só a chegada é reproduzida, mesmo com um pico ainda em processamento', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100000 })
  const played: number[] = []
  const hub = new StudioHub(
    () => {},
    fresh,
    (at) => played.push(at),
  )
  const tv = client(),
    camera = client()
  hub.setScreen(tv.ws)
  hub.duelEnded()
  assert.ok(!hub.state.preparing)
  hub.handle(camera.ws, 'camera', { type: 'register', name: 'Sala', audio: true })
  hub.handle(tv.ws, 'tv', { type: 'ready', id: 1 })
  hub.handle(tv.ws, 'tv', { type: 'auto', on: true })
  hub.handle(camera.ws, 'camera', { type: 'loud' })
  t.mock.timers.tick(3000)
  const peak = hub.lastCapture
  hub.duelEnded()
  t.mock.timers.tick(800)
  const arrival = hub.lastCapture
  assert.notEqual(peak, arrival)
  assert.equal(hub.state.saving, 2)
  hub.finish(peak, true)
  assert.deepEqual(played, [])
  hub.finish(arrival, true)
  assert.deepEqual(played, [arrival])
  assert.equal(hub.state.saving, 0)
  assert.ok(!hub.state.preparing)
  hub.duelEnded()
  t.mock.timers.tick(800)
  hub.cancelFinish()
  hub.finish(hub.lastCapture, true)
  assert.deepEqual(played, [arrival])
  hub.duelEnded()
  t.mock.timers.tick(800)
  hub.finish(hub.lastCapture, false)
  assert.deepEqual(played, [arrival])
  assert.ok(!hub.state.preparing)
  hub.handle(tv.ws, 'tv', { type: 'autoFinish', on: false })
  hub.duelEnded()
  assert.ok(!hub.state.preparing)
  hub.reset()
})
