import { podiumSteps } from './ceremony'
import type { Room, Action, Game, Duel, Team, Round } from './types'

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
  {
    id: 'swing',
    art: 'swing',
    name: 'Balançar o copo',
    type: 'points-only',
    scoreMetric: 'Acertos',
    description:
      'Pendurem um copo num fio e ponham-no a balançar. A dois passos, tentem acertar com bolinhas lá dentro. Contem os acertos de cada equipa em 10 tentativas.',
  },
  {
    id: 'flip',
    art: 'flip',
    name: 'Flip tac toe',
    type: 'points-only',
    scoreMetric: 'Rondas ganhas',
    description:
      'Marquem uma grelha do jogo do galo na mesa. Cada equipa vira o seu copo a partir da beira da mesa e, quando ele cai direito, ocupa uma casa. Três em linha ganham a ronda. Joguem à melhor de três.',
  },
  {
    id: 'catch',
    art: 'catch',
    name: 'Apanhar bolinhas com os copos',
    type: 'points-only',
    scoreMetric: 'Bolinhas',
    description:
      'Lancem as bolinhas com um ressalto na mesa e apanhem-nas com um copo em cada mão. Contem as bolinhas que cada equipa apanha num minuto.',
  },
  {
    id: 'blow',
    art: 'blow',
    name: 'Soprar contra os copos',
    type: 'time-based',
    description:
      'Alinhem 10 copos de plástico na beira da mesa. Com as mãos atrás das costas, soprem até os deitar todos abaixo.',
  },
  {
    id: 'bows',
    art: 'bows',
    name: 'Apanhar os laços com as espátulas',
    type: 'points-only',
    scoreMetric: 'Laços',
    description:
      'Espalhem laços de presente na mesa. Com uma espátula em cada mão, levem-nos para uma taça sem lhes tocar com os dedos. Contem os laços que cada equipa apanha num minuto.',
  },
]
const catalog = 2
export function fresh(): Room {
  return { view: 'home', members: [], teams: [], games: suggestions, history: [], clips: [], catalog }
}
// Rooms saved in the browser keep their own game list. Offer new suggestions once,
// so a game deleted afterwards stays deleted.
export function upgrade(s: Room): Room {
  if ((s.catalog ?? 1) >= catalog) return settle(s)
  const added = ['swing', 'flip', 'catch', 'gift', 'blow', 'bows']
  const known = new Set(s.games.flatMap((g) => [g.id, g.name.trim().toLowerCase()]))
  const games = suggestions.filter(
    (g) => added.includes(g.id) && !known.has(g.id) && !known.has(g.name.toLowerCase()),
  )
  // Rounds used to store a flag and a single player per team.
  const old = s.round as (Round & { individual?: boolean }) | undefined
  const { individual, ...round } = old ?? ({} as Round & { individual?: boolean })
  if (individual) round.size = 1
  if (round.duel?.players)
    round.duel = {
      ...round.duel,
      players: Object.fromEntries(
        Object.entries(round.duel.players).map(([id, who]) => [id, [who].flat()]),
      ),
    }
  return settle({ ...s, catalog, games: [...s.games, ...games], round: old && round })
}
// Until someone creates a team, each person is a team of one.
export const isSolo = (s: Room) => s.teams.every((t) => t.solo)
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
export const finished = (duel: Duel) => duel.teams.every((id) => id in duel.values)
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
  const solo = isSolo(s)
  const size = solo ? 0 : (round.size ?? 0)
  const players = (t: Team) => {
    const drawn = round.lineup?.[t.id]
    // The team may have changed since the draw.
    return drawn?.length === Math.min(size, t.members.length) &&
      drawn.every((id) => t.members.includes(id))
      ? drawn
      : leastPlayed(s, t.members).slice(0, size)
  }
  const remaining = (t: Team) =>
    size && t.members.length
      ? t.members.filter((id) => !played[id]).length
      : Number(!(t.id in round.best))
  const order = [...s.teams]
  const index = new Set(s.history.map((h) => h.timestamp)).size
  if (!solo && order.length > 2) {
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
    order.sort(
      (a, b) =>
        remaining(b) - remaining(a) ||
        (solo
          ? (s.plays?.[a.id] ?? 0) - (s.plays?.[b.id] ?? 0)
          : (counts[a.id] || 0) - (counts[b.id] || 0)),
    )
  const seats = solo ? (round.seats ?? 2) || order.length : 2
  const pair = s.teams.length > 2 && round.picked ? round.picked : order.slice(0, seats).map((t) => t.id)
  const pending = order.reduce((n, t) => n + remaining(t), 0)
  // People choose which games they join, so only announce the next match on request.
  const announce =
    !!round.drawnAt || !!round.picked || (solo ? !Object.keys(round.best).length : pending > 0)
  return { pair, players, remaining, pending, seats, announce }
}
// Everyone plays once in the current game before repeating. Then tonight's total decides.
function leastPlayed(s: Room, ids: string[]) {
  const count = (from: Record<string, number> | undefined, id: string) => from?.[id] ?? 0
  return [...ids].sort(
    (a, b) =>
      count(s.round?.played, a) - count(s.round?.played, b) || count(s.plays, a) - count(s.plays, b),
  )
}
function shuffled<T>(items: T[]) {
  const pool = [...items]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}

const undrawn = { picked: undefined, lineup: undefined, drawnAt: undefined }
const uid = () => Math.random().toString(36).slice(2, 12)
const validName = (name: string) => typeof name === 'string' && name.trim() && name.length <= 48
const validPhoto = (value: unknown, limit: number) =>
  value === undefined ||
  (typeof value === 'string' &&
    value.length < limit &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value))
export function change(s: Room, a: Action, now = Date.now()): Room {
  return settle(reduce(s, a, now))
}
function reduce(s: Room, a: Action, now: number): Room {
  const { teams, members, games, round } = s
  const hasTeam = (id: string) => teams.some((t) => t.id === id)
  const game = games.find((g) => g.id === round?.game)
  const timed = game?.type === 'time-based'
  const duel = round?.duel
  const solo = isSolo(s)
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
      if (validName(a.name) && colors.includes(a.color) && !(solo && round))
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
      if (a.group === 'members' && !(solo && round))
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
      if (solo || !members.some((m) => m.id === a.member) || !hasTeam(a.team)) break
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
      if (members.length < 2 || (solo && round)) break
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
    case 'size':
      if (
        !solo &&
        round &&
        !duel &&
        !Object.keys(round.best).length &&
        [undefined, 1, 2].includes(a.size)
      )
        return { ...s, round: { ...round, ...undrawn, size: a.size } }
      break
    case 'seats':
      if (solo && round && !duel && Number.isInteger(a.seats) && a.seats >= 0 && a.seats !== 1)
        return { ...s, round: { ...round, ...undrawn, seats: a.seats } }
      break
    case 'draw': {
      if (!round || duel || teams.length < 2) break
      const { remaining, seats } = plan(s)
      // Random order first: the stable sorts below only leave ties to chance.
      const order = shuffled(teams).sort(
        (a, b) =>
          Number(!remaining(a)) - Number(!remaining(b)) ||
          (s.plays?.[a.id] ?? 0) - (s.plays?.[b.id] ?? 0),
      )
      const lineup = Object.fromEntries(
        teams.map((t) => [t.id, leastPlayed(s, shuffled(t.members)).slice(0, round.size ?? 0)]),
      )
      const picked = teams.length > 2 ? order.slice(0, seats).map((t) => t.id) : undefined
      return { ...s, round: { ...round, picked, lineup, drawnAt: now } }
    }
    case 'countdown':
      if (round && !duel) return { ...s, round: { ...round, countdown: a.on === true } }
      break
    case 'autoPair':
      if (round && !duel) return { ...s, round: { ...round, ...undrawn } }
      break
    case 'pick': {
      if (!round || duel || !hasTeam(a.id)) break
      const picked = plan(s).pair
      if (picked.includes(a.id))
        return {
          ...s,
          round: { ...round, drawnAt: undefined, picked: picked.filter((id) => id !== a.id) },
        }
      if (solo || picked.length < 2)
        return { ...s, round: { ...round, drawnAt: undefined, picked: [...picked, a.id] } }
      break
    }
    case 'start':
      if (
        round &&
        !duel &&
        Array.isArray(a.teams) &&
        (solo ? a.teams.length >= 2 : a.teams.length === 2) &&
        new Set(a.teams).size === a.teams.length &&
        a.teams.every(hasTeam)
      ) {
        const lineup = plan(s).players
        const goAt = round.countdown === false ? now : now + 3000
        const players = Object.fromEntries(
          a.teams.map((id) => [id, lineup(teams.find((t) => t.id === id)!)]),
        )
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
      if (duel && timed && duel.started === null && !finished(duel)) {
        const goAt = round!.countdown === false ? undefined : now + 3000
        return withDuel({ ...duel, goAt, started: goAt ?? now, elapsed: 0, values: {} })
      }
      break
    case 'cancel':
      if (round) return { ...s, round: { ...round, duel: undefined } }
      break
    case 'pause':
      if (duel && timed && now >= (duel.goAt ?? 0) && !finished(duel))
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
          finished({ ...duel, values })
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
      if (!round || !duel || now < (duel.goAt ?? 0) || !finished(duel)) break
      const best = { ...round.best }
      for (const [id, n] of Object.entries(duel.values))
        best[id] = (timed ? Math.min : Math.max)(best[id] ?? n, n)
      const turns = { ...round.turns },
        played = { ...round.played },
        plays = { ...s.plays }
      for (const id of duel.teams) {
        turns[id] = (turns[id] || 0) + 1
        plays[id] = (plays[id] || 0) + 1
        const lineup = duel.players?.[id] ?? []
        for (const who of lineup) played[who] = (played[who] || 0) + 1
        // Without a lineup the whole team was in the duel.
        for (const who of lineup.length ? lineup : (teams.find((t) => t.id === id)?.members ?? []))
          plays[who] = (plays[who] || 0) + 1
      }
      return { ...s, plays, round: { ...round, ...undrawn, best, turns, played, duel: undefined } }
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
