import test from 'node:test'
import assert from 'node:assert/strict'
import { change, fresh, isSolo, rank, plan, suggestions, upgrade } from '../game'
import { applause, podiumSteps, showdown, rockets, finale } from '../ceremony'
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
  s = change(s, { type: 'select', id: 'swing' })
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
  s = change(s, { type: 'select', id: 'swing' })
  s = change(s, { type: 'start', teams }, 100)
  assert.equal(change(s, { type: 'step', id: teams[0], delta: 1 }, 3000), s)
  assert.equal(change(s, { type: 'save' }, 3000), s)
  assert.notEqual(change(s, { type: 'save' }, 3100), s)
})

test('cada pessoa joga antes de repetir no seu grupo e o cancelamento não gasta uma vez', () => {
  let s = change(organized(), { type: 'select', id: 'swing' })
  s = change(s, { type: 'size', size: 1 })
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
    s = change(s, { type: 'select', id: 'swing' })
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

test('o sorteio escolhe quem jogou menos em toda a noite e mantém-se até guardar', () => {
  for (let run = 0; run < 40; run++) {
    let s = fresh()
    for (let i = 0; i < 3; i++) {
      s = change(s, { type: 'team', name: 'Grupo ' + i, color: '#c34540' })
      for (let j = 0; j < 4; j++) {
        s = change(s, { type: 'member', name: `P${i}${j}`, avatar: '🎄' })
        s = change(s, { type: 'assign', team: s.teams[i].id, member: s.members.at(-1)!.id })
      }
    }
    const least = (ids: string[], n: number) =>
      ids.map((id) => s.plays?.[id] ?? 0).sort((a, b) => a - b)[n - 1]
    // One duel per game, so only the totals of the night can keep it fair.
    for (const [game, size] of [
      ['swing', 1],
      ['flip', 2],
      ['bows', 1],
      ['swing', 2],
      ['catch', 1],
    ] as const) {
      s = change(s, { type: 'select', id: game })
      s = change(s, { type: 'size', size })
      s = change(s, { type: 'draw' }, 100)
      assert.equal(s.round!.drawnAt, 100)
      const { pair, players } = plan(s)
      assert.equal(new Set(pair).size, 2)
      const out = s.teams.find((t) => !pair.includes(t.id))!
      for (const id of pair) {
        assert.ok((s.plays?.[id] ?? 0) <= (s.plays?.[out.id] ?? 0))
        const team = s.teams.find((t) => t.id === id)!
        assert.equal(new Set(players(team)).size, size)
        for (const who of players(team)) assert.ok((s.plays?.[who] ?? 0) <= least(team.members, size))
      }
      s = change(s, { type: 'start', teams: pair }, 200)
      for (const id of pair)
        assert.deepEqual(s.round!.duel!.players![id], players(s.teams.find((t) => t.id === id)!))
      assert.equal(change(s, { type: 'draw' }, 300), s)
      s = change(s, { type: 'save' }, 4000)
      assert.equal(s.round!.drawnAt, undefined)
      s = change(s, { type: 'award' }, 5000)
    }
  }
})

test('o sorteio varia nos empates e adapta-se quando um jogador muda de equipa', () => {
  let s = change(organized(), { type: 'select', id: 'gift' })
  s = change(s, { type: 'size', size: 1 })
  const team = s.teams[0].id
  const names = new Set<string>()
  for (let i = 0; i < 100; i++) {
    s = change(s, { type: 'draw' })
    names.add(plan(s).players(s.teams[0])[0])
  }
  assert.equal(names.size, 3)
  const [gone] = plan(s).players(s.teams[0])
  s = change(s, { type: 'assign', team: s.teams[1].id, member: gone })
  const [now] = plan(s).players(s.teams.find((t) => t.id === team)!)
  assert.ok(now && now !== gone)
})

test('uma sala antiga recebe os novos jogos uma só vez e mantém a partida em curso', () => {
  const old = {
    ...fresh(),
    catalog: undefined,
    games: suggestions.filter((g) => ['cups', 'bows'].includes(g.id)),
    round: { game: 'bows', best: {}, individual: true, duel: { players: { a: 'x' } } },
  } as unknown as ReturnType<typeof fresh>
  let s = upgrade(old)
  assert.equal(s.games.length, 7)
  assert.equal(s.round!.size, 1)
  assert.deepEqual(s.round!.duel!.players, { a: ['x'] })
  s = change(s, { type: 'remove', group: 'games', id: 'blow' })
  assert.equal(upgrade(s), s)
  const own = {
    ...old,
    round: undefined,
    games: [{ ...suggestions.find((g) => g.id === 'gift')!, id: 'meu', name: 'embrulho a dois' }],
  }
  assert.equal(upgrade(own).games.filter((g) => g.name.toLowerCase() === 'embrulho a dois').length, 1)
})

function family(n: number) {
  let s = fresh()
  for (let i = 0; i < n; i++) s = change(s, { type: 'member', name: 'P' + i, avatar: '🎄' })
  return s
}
test('sem equipas cada pessoa joga por si e só ganha pontos quem entra no jogo', () => {
  let s = family(5)
  assert.ok(isSolo(s))
  const ids = s.teams.map((t) => t.id)
  s = change(s, { type: 'select', id: 'blow' })
  s = change(s, { type: 'countdown', on: false })
  assert.equal(plan(s).pair.length, 2)
  s = change(s, { type: 'seats', seats: 0 })
  assert.equal(plan(s).pair.length, 5)
  s = change(s, { type: 'pick', id: ids[0] })
  s = change(s, { type: 'pick', id: ids[3] })
  const group = [ids[1], ids[2], ids[4]]
  assert.deepEqual([...plan(s).pair].sort(), [...group].sort())
  s = change(s, { type: 'start', teams: group }, 0)
  s = change(s, { type: 'done', id: ids[4] }, 1000)
  s = change(s, { type: 'done', id: ids[1] }, 2000)
  assert.equal(change(s, { type: 'save' }, 2500), s)
  s = change(s, { type: 'done', id: ids[2] }, 3000)
  assert.equal(s.round!.duel!.started, null)
  s = change(s, { type: 'save' }, 3500)
  s = change(s, { type: 'award' }, 4000)
  assert.deepEqual(
    s.teams.map((t) => t.points),
    [0, 2, 1, 0, 4],
  )
  // The next draw starts with whoever stayed out.
  s = change(s, { type: 'select', id: 'swing' })
  s = change(s, { type: 'draw' })
  assert.deepEqual([...plan(s).pair].sort(), [ids[0], ids[3]].sort())
})
test('as pessoas acompanham a sala: foto, saída, jogo em curso e passagem a equipas', () => {
  let s = family(3)
  const [a, b] = s.members
  s = change(s, { type: 'memberPhoto', id: a.id, photo: 'data:image/jpeg;base64,abc=' })
  assert.equal(s.teams[0].solo!.photo, 'data:image/jpeg;base64,abc=')
  s = change(s, { type: 'select', id: 'swing' })
  for (const action of [
    { type: 'remove', group: 'members', id: a.id },
    { type: 'team', name: 'Renas', color: '#c34540' },
    { type: 'shuffle' },
    { type: 'assign', team: s.teams[0].id, member: b.id },
  ] as const)
    assert.equal(change(s, action), s)
  s = change(s, { type: 'start', teams: s.teams.slice(0, 2).map((t) => t.id) }, 0)
  s = change(s, { type: 'save' }, 5000)
  s = change(s, { type: 'award' }, 6000)
  const without = change(s, { type: 'remove', group: 'members', id: a.id })
  assert.equal(without.teams.length, 2)
  assert.equal(without.history.length, 1)
  s = change(s, { type: 'shuffle' })
  assert.equal(isSolo(s), false)
  assert.equal(s.teams.length, 2)
  assert.equal(s.history.length, 0)
  for (const t of s.teams) s = change(s, { type: 'remove', group: 'teams', id: t.id })
  assert.equal(s.teams.length, 3)
  // Rooms saved before this existed have people but no teams.
  assert.equal(upgrade({ ...s, teams: [] }).teams.length, 3)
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

test('mudar o nome mantém pontos, histórico, foto, equipa e o jogo em curso', () => {
  const photo = 'data:image/jpeg;base64,abc='
  let s = family(3)
  const { id } = s.members[0]
  s = change(s, { type: 'memberPhoto', id, photo })
  const ids = s.teams.map((t) => t.id)
  s = change(s, { type: 'select', id: 'swing' })
  s = change(s, { type: 'start', teams: ids }, 0)
  s = change(s, { type: 'save' }, 4000)
  s = change(s, { type: 'award' }, 5000)
  s = change(s, { type: 'select', id: 'bows' })
  s = change(s, { type: 'start', teams: ids }, 6000)
  const before = s
  s = change(s, { type: 'rename', id, name: '  Avó Rosa ' })
  assert.deepEqual(s, {
    ...before,
    members: before.members.map((m) => (m.id === id ? { ...m, name: 'Avó Rosa' } : m)),
    teams: before.teams.map((t, i) => (i ? t : { ...t, name: 'Avó Rosa' })),
  })
  assert.ok(s.teams[0].points > 0)
  for (const name of ['', '   ', 'a'.repeat(49), 'Avó Rosa'])
    assert.equal(change(s, { type: 'rename', id, name }), s)
  // In a real team only the person's name changes.
  const teams = change(organized(), { type: 'rename', id: 'x', name: 'Y' })
  const renamed = change(teams, { type: 'rename', id: teams.members[0].id, name: 'Y' })
  assert.deepEqual(renamed.teams, teams.teams)
})

test('as bolas de neve e a bolacha saem das salas guardadas, exceto se já tiverem resultados', () => {
  const snow = { id: 'snow', name: 'Bolas de neve', type: 'points-only' as const, description: '' }
  const saved = { ...fresh(), catalog: 3, games: [snow, { ...snow, id: 'cookie' }, suggestions[0]] }
  const s = upgrade(saved)
  assert.deepEqual(s.games, [suggestions[0]])
  assert.equal(upgrade(s), s)
  const team = change(saved, { type: 'team', name: 'Renas', color: '#c34540' })
  const history = [{ gameId: 'snow', teamId: team.teams[0].id, points: 3, timestamp: 1 }]
  const used = upgrade({ ...team, history })
  assert.deepEqual([used.games, used.history], [[snow, suggestions[0]], history])
  assert.equal(upgrade({ ...saved, round: { game: 'snow', best: {} } }).games.length, 2)
})
