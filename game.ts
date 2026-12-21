import type { Room, Action, Game, Duel, Team } from './types'

export const avatars = ['🎅', '🤶', '🎄', '🎁', '⛄', '🦌', '🔔', '🍪', '🥛', '🕯️', '🐧', '❄️']
export const colors = [
  '#c34540',
  '#24735b',
  '#357bae',
  '#d08a20',
  '#765aa3',
  '#c76429',
  '#cb5a85',
  '#228888',
]
const legacy = [
  'bg-red-500',
  'bg-green-600',
  'bg-blue-500',
  'bg-yellow-500',
  'bg-purple-500',
  'bg-orange-500',
  'bg-pink-500',
  'bg-emerald-500',
]
export function teamColor(color: string) {
  return colors[legacy.indexOf(color)] || (colors.includes(color) ? color : colors[0])
}

export const suggestions: Game[] = [
  {
    id: 'cups',
    art: 'cups',
    name: 'Torre de copos',
    type: 'time-based',
    description:
      'Com 10 copos, constrói uma pirâmide de quatro andares e volta a empilhá-los. Ganha a equipa mais rápida.',
  },
  {
    id: 'snow',
    art: 'snow',
    name: 'Bolas de neve',
    type: 'points-only',
    scoreMetric: 'Acertos',
    description:
      'Façam 10 bolas de papel. A dois passos de um balde, cada equipa tenta acertar o maior número de vezes.',
  },
  {
    id: 'gift',
    art: 'gift',
    name: 'Embrulho a dois',
    type: 'time-based',
    description:
      'Em pares, cada pessoa só pode usar uma mão. Embrulhem uma caixa e terminem com um laço. Ganha o par mais rápido.',
  },
  {
    id: 'cookie',
    art: 'cookie',
    name: 'Bolacha na testa',
    type: 'points-only',
    scoreMetric: 'Bolachas',
    description:
      'Cada pessoa tenta levar uma bolacha da testa até à boca sem usar as mãos. Contem os sucessos de cada equipa em cinco tentativas.',
  },
]
export function fresh(): Room {
  return { view: 'home', members: [], teams: [], games: suggestions, history: [], clips: [] }
}
export const elapsed = (duel: Duel, now: number) =>
  duel.elapsed + (duel.started === null ? 0 : Math.max(0, now - duel.started))
export function clock(ms: number) {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return pad(ms / 60000) + ':' + pad((ms / 1000) % 60) + ',' + pad((ms / 10) % 100)
}
export function rank(best: Record<string, number>, timed: boolean) {
  const ids = Object.keys(best).sort((a, b) => (best[a] - best[b]) * (timed ? 1 : -1))
  return ids.map((teamId) => {
    const index = ids.findIndex((id) => best[id] === best[teamId])
    return {
      teamId,
      place: index + 1,
      points: ids.length - index + (index === 0 ? 1 : 0),
      ...(timed ? { timeSpent: best[teamId] / 1000 } : { numericScore: best[teamId] }),
    }
  })
}
// Rotate opponents between games. Within a game, serve the longest queues first
// so odd team counts and uneven rosters need as few repeat turns as possible.
export function plan(s: Room) {
  const round = s.round!
  const counts = round.turns ?? {}
  const played = round.played ?? {}
  const player = (t: Team) =>
    round.individual ? [...t.members].sort((a, b) => (played[a] || 0) - (played[b] || 0))[0] : undefined
  const remaining = (t: Team) =>
    round.individual && t.members.length
      ? t.members.filter((id) => !played[id]).length
      : Number(!(t.id in round.best))
  const order = [...s.teams]
  const index = new Set(s.history.map((h) => h.timestamp)).size
  if (order.length > 2) {
    // With odd numbers rotate the extra turn as well as the opponent.
    if (order.length % 2) order.push(...order.splice(0, index % order.length))
    const ring: (Team | undefined)[] = order.slice(1)
    if (order.length % 2) ring.push(undefined)
    const rotation = index % ring.length
    const arranged = [order[0], ...ring.slice(rotation), ...ring.slice(0, rotation)]
    order.length = 0
    while (arranged.length) {
      const a = arranged.shift(),
        b = arranged.pop()
      if (a) order.push(a)
      if (b) order.push(b)
    }
  }
  if (order.length > 2)
    order.sort((a, b) => remaining(b) - remaining(a) || (counts[a.id] || 0) - (counts[b.id] || 0))
  const pair = s.teams.length > 2 && round.picked ? round.picked : order.slice(0, 2).map((t) => t.id)
  const pending = order.reduce((n, t) => n + remaining(t), 0)
  return { pair, player, remaining, pending }
}

export function podiumSteps(teams: Team[]) {
  const sorted = [...teams].sort((a, b) => b.points - a.points)
  const place = (team: Team) => sorted.findIndex((t) => t.points === team.points) + 1
  return [3, 2, 1]
    .map((rank) => ({ rank, teams: sorted.filter((t) => place(t) === rank) }))
    .filter((step) => step.teams.length)
}
export const revealTime = (index: number) => 2600 + index * 4200
const uid = () => Math.random().toString(36).slice(2, 12)
const validName = (name: string) => typeof name === 'string' && name.trim() && name.length <= 48
const validPhoto = (value: unknown, limit: number) =>
  value === undefined ||
  (typeof value === 'string' &&
    value.length < limit &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value))
export function change(s: Room, a: Action, now = Date.now()): Room {
  const { teams, members, games, round } = s
  const hasTeam = (id: string) => teams.some((t) => t.id === id)
  const game = games.find((g) => g.id === round?.game)
  const timed = game?.type === 'time-based'
  const duel = round?.duel
  const withDuel = (d: Duel) => ({ ...s, round: { ...round!, duel: d } })
  switch (a.type) {
    case 'view':
      if (
        !['home', 'setup', 'teams', 'games', 'play', 'scoreboard', 'podium', 'media'].includes(a.view) ||
        (a.view === 'podium' && !teams.length)
      )
        return s
      return {
        ...s,
        view: a.view,
        podiumAt: a.view === 'podium' ? now : undefined,
        replay: a.view === 'podium' ? undefined : s.replay,
      }
    case 'advancePodium': {
      if (s.view !== 'podium' || s.podiumAt === undefined) break
      const next = podiumSteps(teams).findIndex((_, i) => s.podiumAt! + revealTime(i) > now)
      if (next >= 0) return { ...s, podiumAt: now - revealTime(next) }
      break
    }
    case 'music':
      if (['natal', 'corrida', 'off'].includes(a.music)) return { ...s, music: a.music }
      break
    case 'volume':
      if (Number.isInteger(a.volume) && a.volume >= 0 && a.volume <= 100)
        return { ...s, volume: a.volume }
      break
    case 'member':
      if (validName(a.name) && avatars.includes(a.avatar) && validPhoto(a.photo, 40000))
        return {
          ...s,
          members: [...members, { id: uid(), name: a.name.trim(), avatar: a.avatar, photo: a.photo }],
        }
      break
    case 'memberPhoto':
      if (members.some((m) => m.id === a.id) && validPhoto(a.photo, 40000))
        return { ...s, members: members.map((m) => (m.id === a.id ? { ...m, photo: a.photo } : m)) }
      break
    case 'team':
      if (validName(a.name) && colors.includes(a.color))
        return {
          ...s,
          teams: [...teams, { id: uid(), name: a.name.trim(), color: a.color, members: [], points: 0 }],
        }
      break
    case 'game': {
      const g = a.game
      if (
        validName(g.name) &&
        ['time-based', 'points-only'].includes(g.type) &&
        typeof g.description === 'string' &&
        typeof g.scoreMetric === 'string'
      )
        return {
          ...s,
          games: [
            ...games,
            {
              id: uid(),
              name: g.name.trim(),
              description: g.description.slice(0, 500),
              type: g.type,
              scoreMetric: g.scoreMetric.slice(0, 36),
            },
          ],
        }
      break
    }
    case 'remove':
      if (a.group === 'members')
        return {
          ...s,
          members: members.filter((m) => m.id !== a.id),
          teams: teams.map((t) => ({ ...t, members: t.members.filter((id) => id !== a.id) })),
        }
      if (a.group === 'teams' && !round && !s.history.some((h) => h.teamId === a.id))
        return { ...s, teams: teams.filter((t) => t.id !== a.id) }
      if (a.group === 'games' && round?.game !== a.id && !s.history.some((h) => h.gameId === a.id))
        return { ...s, games: games.filter((g) => g.id !== a.id) }
      break
    case 'assign':
      if (!members.some((m) => m.id === a.member) || !hasTeam(a.team)) break
      return {
        ...s,
        teams: teams.map((t) => ({
          ...t,
          members:
            t.id === a.team && !t.members.includes(a.member)
              ? [...t.members, a.member]
              : t.members.filter((id) => id !== a.member),
        })),
      }
    case 'shuffle': {
      if (members.length < 2) break
      const pool = members.map((m) => m.id)
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
      }
      const groups = [...teams]
      while (groups.length < 2)
        groups.push({
          id: uid(),
          name: ['Renas', 'Duendes'][groups.length],
          color: colors[groups.length],
          points: 0,
          members: [],
        })
      return {
        ...s,
        teams: groups.map((t, i) => ({ ...t, members: pool.filter((_, k) => k % groups.length === i) })),
      }
    }
    case 'photo':
      if (hasTeam(a.team) && validPhoto(a.photo, 140000))
        return { ...s, teams: teams.map((t) => (t.id === a.team ? { ...t, photo: a.photo } : t)) }
      break
    case 'cheer':
      if (hasTeam(a.id) && now - (s.cheer?.at ?? 0) > 1200)
        return { ...s, cheer: { team: a.id, at: now } }
      break
    case 'select':
      if (!round && games.some((g) => g.id === a.id))
        return { ...s, view: 'play', round: { game: a.id, best: {} } }
      break
    case 'discard':
      return { ...s, view: 'games', round: undefined }
    case 'individual':
      if (round && !duel && !Object.keys(round.best).length)
        return { ...s, round: { ...round, individual: a.on === true, picked: undefined } }
      break
    case 'countdown':
      if (round && !duel) return { ...s, round: { ...round, countdown: a.on === true } }
      break
    case 'autoPair':
      if (round && !duel) return { ...s, round: { ...round, picked: undefined } }
      break
    case 'pick': {
      if (!round || duel || !hasTeam(a.id)) break
      const picked = plan(s).pair
      if (picked.includes(a.id))
        return { ...s, round: { ...round, picked: picked.filter((id) => id !== a.id) } }
      if (picked.length < 2) return { ...s, round: { ...round, picked: [...picked, a.id] } }
      break
    }
    case 'start':
      if (
        round &&
        !duel &&
        Array.isArray(a.teams) &&
        a.teams.length === 2 &&
        new Set(a.teams).size === 2 &&
        a.teams.every(hasTeam)
      ) {
        const { player } = plan(s)
        const goAt = round.countdown === false ? now : now + 3000
        const players: Record<string, string> = {}
        for (const id of a.teams) {
          const who = player(teams.find((t) => t.id === id)!)
          if (who) players[id] = who
        }
        return withDuel({
          teams: a.teams,
          players,
          goAt: round.countdown === false ? undefined : goAt,
          started: timed ? goAt : null,
          elapsed: 0,
          values: timed ? {} : Object.fromEntries(a.teams.map((id) => [id, 0])),
        })
      }
      break
    case 'restart':
      if (duel && timed && duel.started === null && Object.keys(duel.values).length < 2) {
        const goAt = round!.countdown === false ? undefined : now + 3000
        return withDuel({ ...duel, goAt, started: goAt ?? now, elapsed: 0, values: {} })
      }
      break
    case 'cancel':
      if (round) return { ...s, round: { ...round, duel: undefined } }
      break
    case 'pause':
      if (duel && timed && now >= (duel.goAt ?? 0) && Object.keys(duel.values).length < 2)
        return withDuel({
          ...duel,
          elapsed: elapsed(duel, now),
          started: duel.started === null ? now : null,
        })
      break
    case 'done':
      if (
        duel &&
        timed &&
        duel.started !== null &&
        now >= duel.started &&
        duel.teams.includes(a.id) &&
        !(a.id in duel.values)
      ) {
        const time = elapsed(duel, now)
        const values = { ...duel.values, [a.id]: time }
        return withDuel(
          Object.keys(values).length === 2
            ? { ...duel, values, elapsed: time, started: null }
            : { ...duel, values },
        )
      }
      break
    case 'step':
    case 'score':
      if (duel && !timed && now >= (duel.goAt ?? 0) && duel.teams.includes(a.id)) {
        const n = a.type === 'step' ? duel.values[a.id] + a.delta : a.value
        if (Number.isSafeInteger(n) && Math.abs(n) <= 99999)
          return withDuel({ ...duel, values: { ...duel.values, [a.id]: n } })
      }
      break
    case 'save': {
      if (!round || !duel || now < (duel.goAt ?? 0) || Object.keys(duel.values).length !== 2) break
      const best = { ...round.best }
      for (const [id, n] of Object.entries(duel.values))
        best[id] = (timed ? Math.min : Math.max)(best[id] ?? n, n)
      const turns = { ...round.turns },
        played = { ...round.played }
      for (const id of duel.teams) {
        turns[id] = (turns[id] || 0) + 1
        const who = duel.players?.[id]
        if (who) played[who] = (played[who] || 0) + 1
      }
      return { ...s, round: { ...round, best, turns, played, picked: undefined, duel: undefined } }
    }
    case 'award': {
      if (!round || duel || !Object.keys(round.best).length) break
      const results = rank(round.best, timed).map((r) => ({ ...r, gameId: round.game, timestamp: now }))
      return {
        ...s,
        view: a.podium === true ? 'podium' : 'scoreboard',
        podiumAt: a.podium === true ? now : undefined,
        round: undefined,
        history: [...s.history, ...results],
        teams: teams.map((t) => ({
          ...t,
          points: t.points + (results.find((r) => r.teamId === t.id)?.points ?? 0),
        })),
      }
    }
    case 'replay':
      if (s.clips.some((c) => c.id === a.id))
        return { ...s, replay: { id: a.id, at: now, slow: a.slow === true } }
      break
    case 'speed':
      if (s.replay) return { ...s, replay: { ...s.replay, slow: a.slow === true } }
      break
    case 'closeReplay':
      return { ...s, replay: undefined }
    case 'deleteClip':
      return {
        ...s,
        clips: s.clips.filter((c) => c.id !== a.id),
        replay: s.replay?.id === a.id ? undefined : s.replay,
      }
    case 'reset':
      return fresh()
  }
  return s
}
