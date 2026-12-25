import { podiumSteps } from './ceremony'
import { current, isSolo, roster, schedule, shuffled } from './program'
import type { Room, Action, Game, Duel, Match, Team } from './types'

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

export const games: Game[] = [
  {
    id: 'swing',
    name: 'Bola de Natal no copo',
    type: 'points-only',
    scoreMetric: 'Bolas no copo',
    description:
      'Segura uma bola de Natal presa num fio e balança-a até cair dentro do copo, sem usar a outra mão. Conta quantas vezes consegues num minuto.',
  },
  {
    id: 'snow',
    name: 'Apanhar as bolinhas de neve',
    type: 'points-only',
    scoreMetric: 'Bolinhas',
    description:
      'Lançam-se as bolinhas de neve com um ressalto na mesa. Apanha-as com um copo em cada mão. Conta quantas apanhas num minuto.',
  },
  {
    id: 'blow',
    name: 'Soprar os laços',
    type: 'time-based',
    description:
      'Com as mãos atrás das costas, sopra cinco laços de uma ponta da mesa até caírem do outro lado.',
  },
  {
    id: 'flip',
    name: 'Flip tac toe',
    type: 'points-only',
    scoreMetric: 'Rondas ganhas',
    description:
      'Vira o copo a partir da beira da mesa. Quando cai direito, ocupa uma casa do jogo do galo. Três em linha ganham a ronda. Joga-se à melhor de três. Se forem três pessoas, jogam todos contra todos.',
  },
  {
    id: 'spatula',
    name: 'Espátulas de olhos vendados',
    type: 'points-only',
    scoreMetric: 'Bolinhas',
    description:
      'De olhos vendados e com uma espátula em cada mão, apanha as bolinhas da mesa e leva-as para a taça. Conta quantas lá pões num minuto.',
  },
  {
    id: 'gift',
    name: 'Embrulho a dois',
    type: 'time-based',
    description:
      'Dois pares, um contra o outro. Cada pessoa só pode usar uma mão. Embrulhem uma caixa e terminem com um laço. Os dois do par ganham os mesmos pontos.',
  },
]
export const gameOf = (m?: Match) => games.find((g) => g.id === m?.game)
export function fresh(): Room {
  return { view: 'home', members: [], teams: [], history: [], clips: [] }
}
export const load = (saved: Partial<Room> = {}) => settle({ ...fresh(), ...saved })
function settle(s: Room): Room {
  if (!isSolo(s)) {
    // Points won alone do not carry over to teams.
    const teams = s.teams.filter((t) => !t.solo)
    const history = s.history.filter((h) => !h.teamId.startsWith('solo-'))
    if (teams.length === s.teams.length && history.length === s.history.length) return s
    return { ...s, teams, history }
  }
  const teams = s.members.map((m, i): Team => {
    const id = 'solo-' + m.id
    const old = s.teams.find((t) => t.id === id)
    if (old && old.name === m.name && old.solo!.avatar === m.avatar && old.solo!.photo === m.photo)
      return old
    return {
      color: colors[i % colors.length],
      points: 0,
      ...old,
      id,
      name: m.name,
      members: [m.id],
      solo: { avatar: m.avatar, photo: m.photo },
    }
  })
  if (teams.length === s.teams.length && teams.every((t, i) => t === s.teams[i])) return s
  return { ...s, teams, history: s.history.filter((h) => teams.some((t) => t.id === h.teamId)) }
}
export const elapsed = (duel: Duel, now: number) =>
  duel.elapsed + (duel.started === null ? 0 : Math.max(0, now - duel.started))
export const finished = (m: Match, duel: Duel) => m.sides.every((_, i) => i in duel.values)
export function clock(ms: number) {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return pad(ms / 60000) + ':' + pad((ms / 1000) % 60) + ',' + pad((ms / 10) % 100)
}
// The winner gets 3 points and the last side 1. With three sides, second place gets 2.
// Equal results get equal points.
export function rank(values: Record<string, number>, timed: boolean) {
  const ids = Object.keys(values).sort((a, b) => (values[a] - values[b]) * (timed ? 1 : -1))
  return ids.map((id) => {
    const place = ids.findIndex((other) => values[other] === values[id]) + 1
    return { id, place, points: place === 1 ? 3 : place < ids.length ? 2 : 1 }
  })
}

const count = (s: Room, m: Match, by: number) => ({
  ...s.plays,
  ...Object.fromEntries(m.sides.flat().map((id) => [id, (s.plays?.[id] ?? 0) + by])),
})
const award = (teams: Team[], results: { teamId: string; points: number }[], by: number) =>
  teams.map((t) => {
    const won = results.filter((r) => r.teamId === t.id).reduce((sum, r) => sum + r.points, 0)
    return won ? { ...t, points: t.points + won * by } : t
  })
const uid = () => Math.random().toString(36).slice(2, 12)
const validName = (name: string) => typeof name === 'string' && name.trim() && name.length <= 48
const validPhoto = (value: unknown, limit: number) =>
  value === undefined ||
  (typeof value === 'string' &&
    value.length < limit &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value))
export function change(s: Room, a: Action, now = Date.now()): Room {
  const next = settle(reduce(s, a, now))
  if (!next.program || crew(next) === crew(s)) return next
  // Points won alone do not carry over to teams, so neither does the program.
  if (isSolo(s) !== isSolo(next)) return { ...next, program: undefined }
  return replan(next)
}
const crew = (s: Room) => [...roster(s)].sort().join()
// Someone arrived, left or changed team. Keep what was played and draw the rest again.
function replan(s: Room): Room {
  const { games, queue, done } = s.program!
  const now = s.duel ? queue.slice(0, 1) : []
  return {
    ...s,
    program: { ...s.program!, queue: [...now, ...schedule(s, games, [...done, ...now])] },
  }
}
function reduce(s: Room, a: Action, now: number): Room {
  const { teams, members, program, duel } = s
  const hasTeam = (id: string) => teams.some((t) => t.id === id)
  const match = current(s)
  const timed = gameOf(match)?.type === 'time-based'
  const solo = isSolo(s)
  const withDuel = (d: Duel) => ({ ...s, duel: d })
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
      const next = podiumSteps(teams).find((step) => s.podiumAt! + step.at > now)
      if (next) return { ...s, podiumAt: now - next.at }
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
    case 'rename':
      if (validName(a.name) && members.some((m) => m.id === a.id && m.name !== a.name.trim()))
        return {
          ...s,
          members: members.map((m) => (m.id === a.id ? { ...m, name: a.name.trim() } : m)),
        }
      break
    case 'team':
      if (validName(a.name) && colors.includes(a.color) && !duel)
        return {
          ...s,
          teams: [...teams, { id: uid(), name: a.name.trim(), color: a.color, members: [], points: 0 }],
        }
      break
    case 'remove':
      if (a.group === 'members' && !duel)
        return {
          ...s,
          members: members.filter((m) => m.id !== a.id),
          teams: teams.map((t) => ({ ...t, members: t.members.filter((id) => id !== a.id) })),
        }
      if (a.group === 'teams' && !duel && !s.history.some((h) => h.teamId === a.id))
        return { ...s, teams: teams.filter((t) => t.id !== a.id) }
      break
    case 'assign':
      if (solo || duel || !members.some((m) => m.id === a.member) || !hasTeam(a.team)) break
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
      if (members.length < 2 || duel) break
      const pool = shuffled(members.map((m) => m.id))
      const groups = teams.filter((t) => !t.solo)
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
    case 'begin': {
      if (duel || !Array.isArray(a.games)) break
      const chosen = games.map((g) => g.id).filter((id) => a.games.includes(id))
      const queue = schedule(s, chosen)
      if (!queue.length) break
      // Starting over keeps the points already won.
      return {
        ...s,
        view: 'play',
        program: { games: chosen, lap: (program?.lap ?? 0) + 1, queue, done: [] },
      }
    }
    case 'now': {
      const next = program?.queue.find((m) => m.id === a.id)
      if (!next || duel) break
      const queue = [next, ...program!.queue.filter((m) => m !== next)]
      return { ...s, view: 'play', program: { ...program!, queue } }
    }
    case 'later': {
      if (!match || duel || program!.queue.length < 2) break
      const [first, ...rest] = program!.queue
      const last = program!.done.at(-1)?.game
      const next = rest.find((m) => m.game !== last) ?? rest[0]
      return {
        ...s,
        program: { ...program!, queue: [next, ...rest.filter((m) => m !== next), first] },
      }
    }
    case 'countdown':
      if (!duel) return { ...s, countdown: a.on === true }
      break
    case 'start':
      if (match && !duel) {
        const goAt = s.countdown === false ? undefined : now + 3000
        return {
          ...s,
          view: 'play',
          duel: {
            goAt,
            started: timed ? (goAt ?? now) : null,
            elapsed: 0,
            values: timed ? {} : Object.fromEntries(match.sides.map((_, i) => [i, 0])),
          },
        }
      }
      break
    case 'restart':
      if (duel && timed && duel.started === null && !finished(match!, duel)) {
        const goAt = s.countdown === false ? undefined : now + 3000
        return withDuel({ ...duel, goAt, started: goAt ?? now, elapsed: 0, values: {} })
      }
      break
    case 'cancel':
      if (duel) return { ...s, duel: undefined }
      break
    case 'pause':
      if (duel && timed && now >= (duel.goAt ?? 0) && !finished(match!, duel))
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
        Object.keys(match!.sides).includes(a.id) &&
        !(a.id in duel.values)
      ) {
        const time = elapsed(duel, now)
        const values = { ...duel.values, [a.id]: time }
        return withDuel(
          finished(match!, { ...duel, values })
            ? { ...duel, values, elapsed: time, started: null }
            : { ...duel, values },
        )
      }
      break
    case 'step':
    case 'score':
      if (duel && !timed && now >= (duel.goAt ?? 0) && Object.keys(match!.sides).includes(a.id)) {
        const n = a.type === 'step' ? duel.values[a.id] + a.delta : a.value
        if (Number.isSafeInteger(n) && Math.abs(n) <= 99999)
          return withDuel({ ...duel, values: { ...duel.values, [a.id]: n } })
      }
      break
    case 'save': {
      if (!match || !duel || now < (duel.goAt ?? 0) || !finished(match, duel)) break
      const results = rank(duel.values, timed).flatMap(({ id, points }) => {
        const who = match.sides[Number(id)]
        const value = duel.values[id]
        // In a pair, both people win the same points for their own teams.
        return teams
          .filter((t) => t.members.some((m) => who.includes(m)))
          .map((t) => ({
            gameId: match.game,
            teamId: t.id,
            who,
            points,
            timestamp: now,
            ...(timed ? { timeSpent: value / 1000 } : { numericScore: value }),
          }))
      })
      return {
        ...s,
        duel: undefined,
        program: {
          ...program!,
          queue: program!.queue.slice(1),
          done: [...program!.done, { ...match, at: now }],
        },
        plays: count(s, match, 1),
        history: [...s.history, ...results],
        teams: award(teams, results, 1),
      }
    }
    case 'undo': {
      const last = program?.done.at(-1)
      if (!last || duel) break
      const { at, ...again } = last
      const undone = {
        ...s,
        program: { ...program!, queue: [again, ...program!.queue], done: program!.done.slice(0, -1) },
        plays: count(s, last, -1),
        history: s.history.filter((h) => h.timestamp !== at),
        teams: award(
          teams,
          s.history.filter((h) => h.timestamp === at),
          -1,
        ),
      }
      // Whoever played may have left since.
      return last.sides.flat().every((id) => roster(s).has(id)) ? undone : replan(undone)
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
