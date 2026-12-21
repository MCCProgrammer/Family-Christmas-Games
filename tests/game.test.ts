import test from 'node:test'
import assert from 'node:assert/strict'
import { change, fresh, rank, plan, podiumSteps } from '../game'
import { peakLevel } from '../highlights'

function organized() {
  let s = fresh()
  for (const name of ['Rita', 'Rui', 'Miguel', 'Paulo', 'Maria'])
    s = change(s, { type: 'member', name, avatar: '🎄' })
  return change(s, { type: 'shuffle' })
}

test('sorteio equilibrado, atribuição única e remoção sem referências perdidas', () => {
  let s = organized()
  assert.deepEqual(
    s.teams.map((t) => t.members.length),
    [3, 2],
  )
  const id = s.teams[0].members[0]
  s = change(s, { type: 'assign', team: s.teams[1].id, member: id })
  assert.equal(s.teams.flatMap((t) => t.members).filter((m) => m === id).length, 1)
  s = change(s, { type: 'remove', group: 'members', id })
  assert.ok(!s.teams.flatMap((t) => t.members).includes(id))
})
test('o tempo em pausa não conta e ninguém ganha sem terminar', () => {
  let s = organized()
  const teams = s.teams.map((t) => t.id)
  s = change(s, { type: 'select', id: 'cups' })
  s = change(s, { type: 'countdown', on: false })
  s = change(s, { type: 'start', teams }, 100)
  s = change(s, { type: 'pause' }, 1200)
  s = change(s, { type: 'done', id: teams[0] }, 1500)
  assert.deepEqual(s.round!.duel!.values, {})
  s = change(s, { type: 'pause' }, 2100)
  s = change(s, { type: 'done', id: teams[1] }, 2300)
  assert.equal(change(s, { type: 'save' }), s)
  s = change(s, { type: 'done', id: teams[0] }, 2450)
  s = change(s, { type: 'save' })
  assert.deepEqual(s.round!.best, { [teams[1]]: 1300, [teams[0]]: 1450 })
  s = change(s, { type: 'award' })
  assert.equal(s.history[0].timeSpent, 1.3)
  assert.equal(change(s, { type: 'award' }), s)
})
test('o melhor resultado mantém-se no histórico e o empate vale pontos iguais', () => {
  let s = organized()
  const teams = s.teams.map((t) => t.id)
  s = change(s, { type: 'select', id: 'snow' })
  s = change(s, { type: 'countdown', on: false })
  for (const value of [8, 2]) {
    s = change(s, { type: 'start', teams })
    s = change(s, { type: 'score', id: teams[0], value })
    s = change(s, { type: 'save' })
  }
  s = change(s, { type: 'award' })
  assert.equal(s.history[0].numericScore, 8)
  assert.deepEqual(
    rank({ A: 4, B: 4, C: 2 }, false).map((t) => [t.place, t.points]),
    [
      [1, 4],
      [1, 4],
      [3, 1],
    ],
  )
})
test('deteta o som mais forte e rejeita áudio silencioso', () => {
  const pcm = Buffer.alloc(8000 * 2)
  assert.throws(() => peakLevel(pcm))
  for (let i = 9600; i < 12800; i += 2) pcm.writeInt16LE(16384, i)
  assert.deepEqual(peakLevel(pcm), { db: -6, peak: 0.7 })
})

test('a foto é opcional, validada e pode voltar ao ícone sem mudar a equipa', () => {
  const photo = 'data:image/jpeg;base64,abc='
  const room = change(fresh(), { type: 'member', name: 'Joana', avatar: '🎅', photo })
  const { id } = room.members[0]
  assert.equal(room.members[0].photo, photo)
  for (const invalid of ['https://example.org', 'data:image/png;base64,abc=', photo + 'a'.repeat(40000)])
    assert.equal(change(room, { type: 'memberPhoto', id, photo: invalid }), room)
  const restored = change(room, { type: 'memberPhoto', id })
  assert.equal(restored.members[0].photo, undefined)
  assert.equal(restored.members[0].avatar, '🎅')
  assert.equal(change(restored, { type: 'memberPhoto', id, photo }).members[0].photo, photo)
})

test('a partida é comum, bloqueia chegadas e pontos prematuros e permite uma segunda partida', () => {
  let s = change(organized(), { type: 'select', id: 'cups' })
  const teams = plan(s).pair
  s = change(s, { type: 'start', teams }, 100)
  assert.equal(s.round!.duel!.started, 3100)
  assert.equal(change(s, { type: 'done', id: teams[0] }, 3099), s)
  assert.equal(change(s, { type: 'pause' }, 500), s)
  s = change(s, { type: 'done', id: teams[0] }, 4000)
  assert.equal(s.round!.duel!.values[teams[0]], 900)
  s = change(s, { type: 'pause' }, 4500)
  s = change(s, { type: 'restart' }, 5000)
  assert.equal(s.round!.duel!.started, 8000)
  assert.deepEqual(s.round!.duel!.values, {})
  s = change(s, { type: 'discard' })
  s = change(s, { type: 'select', id: 'snow' })
  s = change(s, { type: 'start', teams }, 100)
  assert.equal(change(s, { type: 'step', id: teams[0], delta: 1 }, 3000), s)
  assert.equal(change(s, { type: 'save' }, 3000), s)
  assert.notEqual(change(s, { type: 'save' }, 3100), s)
})

test('cada pessoa joga antes de repetir no seu grupo e o cancelamento não gasta uma vez', () => {
  let s = change(organized(), { type: 'select', id: 'snow' })
  s = change(s, { type: 'individual', on: true })
  const first = plan(s).pair
  s = change(s, { type: 'start', teams: first })
  const players = s.round!.duel!.players
  s = change(s, { type: 'cancel' })
  assert.equal(plan(s).pending, 5)
  for (const n of [5, 3, 1]) {
    assert.equal(plan(s).pending, n)
    s = change(s, { type: 'start', teams: plan(s).pair }, 0)
    if (n === 5) assert.deepEqual(s.round!.duel!.players, players)
    s = change(s, { type: 'save' }, 4000)
  }
  assert.equal(plan(s).pending, 0)
  assert.deepEqual(Object.values(s.round!.played!).sort(), [1, 1, 1, 1, 2])
  s = change(s, { type: 'award', podium: true }, 5000)
  assert.equal(s.view, 'podium')
  assert.equal(s.podiumAt, 5000)
  assert.equal(s.history.length, 2)
  assert.deepEqual(
    podiumSteps(s.teams).map((step) => step.rank),
    [1],
  )
})

test('o plano inclui equipas ímpares, aceita trocas e muda o adversário entre jogos', () => {
  for (const n of [3, 4, 5, 6]) {
    let s = fresh()
    for (let i = 0; i < n; i++) s = change(s, { type: 'team', name: 'Grupo ' + i, color: '#c34540' })
    s = change(s, { type: 'select', id: 'snow' })
    const first = plan(s).pair
    s = change(s, { type: 'pick', id: first[0] })
    assert.equal(plan(s).pair.length, 1)
    s = change(s, { type: 'autoPair' })
    assert.deepEqual(plan(s).pair, first)
    for (let i = 0; i < Math.ceil(n / 2); i++) {
      const teams = plan(s).pair
      assert.equal(new Set(teams).size, 2)
      s = change(s, { type: 'start', teams }, 0)
      s = change(s, { type: 'save' }, 4000)
    }
    assert.equal(plan(s).pending, 0)
    assert.equal(Object.keys(s.round!.best).length, n)
    s = change(s, { type: 'award' })
    s = change(s, { type: 'select', id: 'cups' })
    if (n % 2 === 0) assert.notDeepEqual(plan(s).pair, first)
  }
})
