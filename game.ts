import type { Room, Action, Game, Duel } from './types'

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
      return { ...s, view: a.view }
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
    case 'pick': {
      if (!round || duel || !hasTeam(a.id)) break
      const picked = round.picked ?? []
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
      )
        return withDuel({
          teams: a.teams,
          started: timed ? now : null,
          elapsed: 0,
          values: timed ? {} : Object.fromEntries(a.teams.map((id) => [id, 0])),
        })
      break
    case 'cancel':
      if (round) return { ...s, round: { ...round, duel: undefined } }
      break
    case 'pause':
      if (duel && timed && Object.keys(duel.values).length < 2)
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
      if (duel && !timed && duel.teams.includes(a.id)) {
        const n = a.type === 'step' ? duel.values[a.id] + a.delta : a.value
        if (Number.isSafeInteger(n) && Math.abs(n) <= 99999)
          return withDuel({ ...duel, values: { ...duel.values, [a.id]: n } })
      }
      break
    case 'save': {
      if (!round || !duel || Object.keys(duel.values).length !== 2) break
      const best = { ...round.best }
      for (const [id, n] of Object.entries(duel.values))
        best[id] = (timed ? Math.min : Math.max)(best[id] ?? n, n)
      return { ...s, round: { ...round, best, picked: [], duel: undefined } }
    }
    case 'award': {
      if (!round || duel || !Object.keys(round.best).length) break
      const results = rank(round.best, timed).map((r) => ({ ...r, gameId: round.game, timestamp: now }))
      return {
        ...s,
        view: 'scoreboard',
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
