import test from 'node:test'
import assert from 'node:assert/strict'
import { change, fresh, games, load, rank } from '../game'
import { contenders, current, isSolo, roster, schedule, turns } from '../program'
import type { Match, Room } from '../types'
import { applause, podiumSteps, showdown, rockets, finale } from '../ceremony'
import { peakLevel } from '../highlights'

const all = games.map((g) => g.id)
function organized() {
  let s = fresh()
  for (const name of ['Rita', 'Rui', 'Miguel', 'Paulo', 'Maria'])
    s = change(s, { type: 'member', name, avatar: '🎄' })
  return change(s, { type: 'shuffle' })
}
function family(n: number) {
  let s = fresh()
  for (let i = 0; i < n; i++) s = change(s, { type: 'member', name: 'P' + i, avatar: '🎄' })
  return s
}
function grouped(...sizes: number[]) {
  let s = fresh()
  sizes.forEach((size, i) => {
    s = change(s, { type: 'team', name: 'Grupo ' + i, color: '#c34540' })
    for (let j = 0; j < size; j++) {
      s = change(s, { type: 'member', name: `P${i}${j}`, avatar: '🎄' })
      s = change(s, { type: 'assign', team: s.teams[i].id, member: s.members.at(-1)!.id })
    }
  })
  return s
}
const repeats = (list: Match[]) => list.filter((m, i) => m.game === list[i - 1]?.game).length
// Play the first match, giving each side the value at its position.
function play(s: Room, at: number, values = [2, 1, 0]) {
  s = change(s, { type: 'countdown', on: false })
  s = change(s, { type: 'start' }, at)
  const timed = s.duel!.started !== null
  const sides = current(s)!.sides
  sides.forEach((_, i) => {
    s = timed
      ? change(s, { type: 'done', id: String(i) }, at + 100 * (i + 1))
      : change(s, { type: 'score', id: String(i), value: values[i] }, at)
  })
  return change(s, { type: 'save' }, at + 1000)
}

test('sozinhos: todos jogam cada jogo uma vez, com os jogos sempre a rodar', () => {
  for (const n of [4, 5, 6, 7, 8, 9, 10, 13, 18]) {
    const s = family(n)
    const queue = schedule(s, all)
    // Everyone plays six times. Only those who repeat the gift miss another game.
    assert.deepEqual([...new Set(turns(s, queue).values())], [6], `${n} pessoas`)
    for (const { id } of s.members) {
      const played = queue.filter((m) => m.sides.flat().includes(id)).map((m) => m.game)
      assert.ok(played.includes('gift'))
      assert.equal(new Set(played).size, 6 - (played.filter((g) => g === 'gift').length - 1))
    }
    assert.equal(repeats(queue), 0)
    for (const m of queue) {
      assert.ok(m.sides.length === 2 || (m.sides.length === 3 && m.game !== 'gift' && n % 2))
      for (const side of m.sides) assert.ok(side.length === (m.game === 'gift' ? 2 : 1))
    }
  }
})
test('com duas ou três pessoas o embrulho fica de fora', () => {
  for (const n of [2, 3]) {
    const s = family(n)
    const queue = schedule(s, all)
    assert.equal(queue.length, 5)
    assert.deepEqual([...new Set(turns(s, queue).values())], [5])
  }
  assert.deepEqual(schedule(family(1), all), [])
})
test('em equipas: só se defrontam equipas diferentes e os pares são mistos', () => {
  for (const sizes of [
    [3, 3],
    [4, 4],
    [3, 2],
    [5, 2],
    [4, 3],
    [2, 2, 2],
    [3, 2, 2],
    [3, 3, 3],
    [5, 1, 1],
  ]) {
    const s = grouped(...sizes)
    const team = roster(s)
    const queue = schedule(s, all)
    assert.equal(repeats(queue), 0, sizes.join())
    assert.ok(
      queue.some((m) => m.game === 'gift'),
      sizes.join(),
    )
    for (const m of queue) {
      if (m.game === 'gift')
        assert.deepEqual(
          m.sides.map((side) => side.length),
          [2, 2],
        )
      if (m.game === 'gift')
        for (const side of m.sides) assert.ok(new Set(side.map((id) => team.get(id))).size > 1)
      else assert.equal(new Set(m.sides.flat().map((id) => team.get(id))).size, m.sides.length)
      assert.equal(new Set(m.sides.flat()).size, m.sides.flat().length)
    }
    const counts = [...turns(s, queue).values()]
    assert.ok(Math.min(...counts) >= 6)
    if (new Set(sizes).size === 1) assert.deepEqual([...new Set(counts)], [6])
  }
})
test('os dois do par ganham os mesmos pontos, cada um para a sua equipa', () => {
  for (const s0 of [family(4), grouped(1, 1, 1, 1)]) {
    let s = change(s0, { type: 'begin', games: ['gift'] })
    const [first, second] = current(s)!.sides
    s = play(s, 0)
    const points = (id: string) => s.teams.find((t) => t.members.includes(id))!.points
    assert.deepEqual([...first, ...second].map(points), [3, 3, 1, 1])
    assert.equal(s.history.length, 4)
    assert.equal(s.history[0].timeSpent, 0.1)
  }
})
test('guardar dá os pontos e passa à partida seguinte; anular repõe tudo', () => {
  let s = change(family(6), { type: 'begin', games: all })
  assert.equal(s.view, 'play')
  const total = s.program!.queue.length
  const before = s
  s = play(s, 5000)
  assert.equal(s.duel, undefined)
  assert.equal(s.program!.queue.length, total - 1)
  assert.notEqual(current(s)!.game, s.program!.done[0].game)
  assert.ok(s.teams.some((t) => t.points === 3))
  const undone = change(s, { type: 'undo' })
  assert.deepEqual(undone.teams, before.teams)
  assert.deepEqual(undone.history, [])
  assert.deepEqual(undone.program, before.program)
  assert.ok(Object.values(undone.plays!).every((n) => n === 0))
  for (let i = 1; i < total; i++) s = play(s, 5000 + i * 2000)
  assert.equal(current(s), undefined)
  assert.deepEqual([...new Set(Object.values(s.plays!))], [6])
  assert.equal(change(s, { type: 'start' }), s)
  // Another lap keeps the points.
  const again = change(s, { type: 'begin', games: all })
  assert.equal(again.program!.lap, 2)
  assert.deepEqual(again.teams, s.teams)
})
test('uma partida pode ficar para depois ou ser escolhida na lista', () => {
  let s = change(family(6), { type: 'begin', games: all })
  const [first] = s.program!.queue
  const chosen = s.program!.queue[4]
  s = change(s, { type: 'later' })
  assert.equal(s.program!.queue.at(-1), first)
  assert.notEqual(current(s)!.id, first.id)
  s = change(s, { type: 'now', id: chosen.id })
  assert.equal(current(s), chosen)
  s = change(s, { type: 'start' }, 0)
  for (const action of [
    { type: 'later' },
    { type: 'undo' },
    { type: 'now', id: first.id },
    { type: 'begin', games: all },
    { type: 'shuffle' },
    { type: 'team', name: 'Renas', color: '#c34540' },
    { type: 'remove', group: 'members', id: s.members[0].id },
  ] as const)
    assert.equal(change(s, action), s)
})
test('quem chega a meio entra no programa e quem sai deixa de aparecer', () => {
  let s = change(family(6), { type: 'begin', games: all })
  for (let i = 0; i < 4; i++) s = play(s, i * 2000)
  const { done } = s.program!
  // Someone arrives during a match, which carries on.
  s = change(s, { type: 'start' }, 9000)
  const now = current(s)
  s = change(s, { type: 'member', name: 'Tia', avatar: '🎄' })
  assert.equal(current(s), now)
  assert.deepEqual(s.program!.done, done)
  s = change(s, { type: 'cancel' })
  const list = [...done, ...s.program!.queue]
  // Everyone still gets the gift, and at most the games missed by repeating a match.
  for (const { id } of s.members) {
    const played = list.filter((m) => m.sides.flat().includes(id)).map((m) => m.game)
    assert.ok(played.includes('gift') && played.length >= 6)
  }
  const counts = [...turns(s, list).values()]
  assert.ok(Math.min(...counts) >= 6 && Math.max(...counts) <= 9, counts.join())
  const { id } = s.members[0]
  s = change(s, { type: 'remove', group: 'members', id })
  assert.ok(!s.program!.queue.flatMap((m) => m.sides.flat()).includes(id))
  while (s.program!.done.length) s = change(s, { type: 'undo' })
  assert.ok(!s.program!.queue.flatMap((m) => m.sides.flat()).includes(id))
  assert.ok(s.teams.every((t) => t.points === 0))
})
test('passar a equipas recomeça o programa e trocar de equipa refaz os pares', () => {
  let s = play(change(family(6), { type: 'begin', games: all }), 0)
  s = change(s, { type: 'shuffle' })
  assert.equal(isSolo(s), false)
  assert.equal(s.program, undefined)
  assert.equal(s.history.length, 0)
  s = change(s, { type: 'begin', games: all })
  s = change(s, { type: 'assign', team: s.teams[1].id, member: s.teams[0].members[0] })
  const team = roster(s)
  for (const m of s.program!.queue.filter((x) => x.game !== 'gift'))
    assert.equal(new Set(m.sides.flat().map((id) => team.get(id))).size, m.sides.length)
})
test('a pausa não conta, a partida só começa no «Já!» e ninguém ganha sem terminar', () => {
  let s = change(family(2), { type: 'begin', games: ['blow'] })
  s = change(s, { type: 'start' }, 100)
  assert.equal(s.duel!.started, 3100)
  assert.equal(change(s, { type: 'done', id: '0' }, 3000), s)
  s = change(s, { type: 'pause' }, 4100)
  assert.equal(change(s, { type: 'done', id: '0' }, 4500), s)
  s = change(s, { type: 'pause' }, 5100)
  assert.equal(change(s, { type: 'done', id: 'length' }, 5200), s)
  s = change(s, { type: 'done', id: '1' }, 5300)
  assert.equal(change(s, { type: 'save' }, 5400), s)
  s = change(s, { type: 'done', id: '0' }, 5500)
  assert.deepEqual(s.duel!.values, { 0: 1400, 1: 1200 })
  s = change(s, { type: 'save' }, 6000)
  assert.deepEqual(s.teams.map((t) => t.points).sort(), [1, 3])
})
test('pontos: vitória 3, último 1 e os empates valem o mesmo', () => {
  const points = (values: Record<string, number>, timed = false) =>
    rank(values, timed).map((r) => [r.id, r.points])
  assert.deepEqual(points({ 0: 4, 1: 6 }), [
    ['1', 3],
    ['0', 1],
  ])
  assert.deepEqual(points({ 0: 4, 1: 6 }, true), [
    ['0', 3],
    ['1', 1],
  ])
  assert.deepEqual(points({ 0: 5, 1: 5 }), [
    ['0', 3],
    ['1', 3],
  ])
  assert.deepEqual(points({ 0: 1, 1: 9, 2: 4 }), [
    ['1', 3],
    ['2', 2],
    ['0', 1],
  ])
})
test('mudar o nome mantém pontos, histórico, programa e a partida em curso', () => {
  let s = play(change(family(4), { type: 'begin', games: all }), 0)
  s = change(s, { type: 'start' }, 6000)
  const { id } = s.members[0]
  const before = s
  s = change(s, { type: 'rename', id, name: '  Avó Rosa ' })
  assert.deepEqual(s, {
    ...before,
    members: before.members.map((m) => (m.id === id ? { ...m, name: 'Avó Rosa' } : m)),
    teams: before.teams.map((t, i) => (i ? t : { ...t, name: 'Avó Rosa' })),
  })
  assert.ok(contenders(s, { id: '', game: 'snow', sides: [[id]] })[0].team.name === 'Avó Rosa')
  for (const name of ['', '   ', 'a'.repeat(49), 'Avó Rosa'])
    assert.equal(change(s, { type: 'rename', id, name }), s)
})
test('uma sala guardada volta igual', () => {
  const s = play(change(family(5), { type: 'begin', games: all }), 0)
  assert.deepEqual(load(JSON.parse(JSON.stringify(s))), JSON.parse(JSON.stringify(s)))
})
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
test('a final revela o segundo e o primeiro ao mesmo tempo, depois de todos os outros', () => {
  const room = family(6)
  const teams = room.teams.map((t, i) => ({ ...t, points: [9, 7, 5, 3, 3, 1][i] }))
  const steps = podiumSteps(teams)
  assert.deepEqual(
    steps.map((step) => [step.rank, step.teams.length]),
    [
      [4, 3],
      [3, 1],
      [2, 1],
      [1, 1],
    ],
  )
  assert.ok(steps[0].at < steps[1].at)
  assert.equal(steps[2].at, steps[3].at)
  assert.equal(steps[3].at - steps[1].at, applause + showdown)
  assert.ok(rockets.every((r) => r.at < finale && r.y < 0.6))
  let s = { ...room, teams }
  s = change(s, { type: 'view', view: 'podium' }, 0)
  s = change(s, { type: 'advancePodium' }, 100)
  s = change(s, { type: 'advancePodium' }, 200)
  s = change(s, { type: 'advancePodium' }, 300)
  assert.equal(s.podiumAt, 300 - steps[3].at)
  assert.equal(change(s, { type: 'advancePodium' }, 400), s)
})
