import type { Match, Room, Team } from './types'

const tries = 200

// Until someone creates a team, each person is a team of one.
export const isSolo = (s: Room) => s.teams.every((t) => t.solo)

// Who can play, and for which team. Empty when there is nobody to play against.
export function roster(s: Room) {
  const teams = s.teams.filter((t) => t.members.length)
  return new Map(teams.length < 2 ? [] : teams.flatMap((t) => t.members.map((m) => [m, t.id] as const)))
}
type Roster = ReturnType<typeof roster>

export function shuffled<T>(items: Iterable<T>) {
  const pool = [...items]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}
const least = (ids: string[], load: Map<string, number>) =>
  shuffled(ids).sort((a, b) => load.get(a)! - load.get(b)!)

// Put everyone in twos, always from different teams. If one person is left they make a three.
// When that is impossible, someone who has played less than others plays again.
function couples(pending: string[], team: Roster, load: Map<string, number>, allies: boolean) {
  const groups = new Map<string, string[]>()
  for (const id of shuffled(pending))
    groups.set(team.get(id)!, [...(groups.get(team.get(id)!) ?? []), id])
  // Drawing from the two largest teams leaves as few people over as possible.
  const largest = () =>
    shuffled([...groups.values()].filter((g) => g.length)).sort((a, b) => b.length - a.length)
  const pairs: string[][] = []
  for (let [a, b] = largest(); b; [a, b] = largest()) pairs.push([a.pop()!, b.pop()!])
  const rest = largest()[0] ?? []
  const extra = new Map(load)
  // Pairs for the gift always have two people, so only one-to-one games make a three.
  if (!allies && rest.length === 1)
    pairs.find((p) => p.every((id) => team.get(id) !== team.get(rest[0])))?.push(rest.pop()!)
  function partner(id?: string) {
    const used = allies ? pairs.flat() : []
    const free = [...team.keys()].filter((x) => x !== id && (!id || team.get(x) !== team.get(id)))
    const [found] = least(free, extra).sort((a, b) => +used.includes(a) - +used.includes(b))
    if (found) extra.set(found, extra.get(found)! + 1)
    return found
  }
  for (const id of rest) pairs.push([id, partner(id)])
  if (allies && pairs.length % 2) {
    const first = partner()
    pairs.push([first, partner(first)])
  }
  return pairs
}
function matches(
  game: string,
  pending: string[],
  team: Roster,
  load: Map<string, number>,
): Match[] | null {
  const id = () => Math.random().toString(36).slice(2, 12)
  const pairs = couples(pending, team, load, game === 'gift')
  if (game !== 'gift') return pairs.map((p) => ({ id: id(), game, sides: p.map((who) => [who]) }))
  // Two pairs at a time, and nobody can be in both.
  const result: Match[] = []
  const left = shuffled(pairs)
  while (left.length) {
    const first = left.pop()!
    const other = left.findIndex((p) => !p.some((who) => first.includes(who)))
    if (other < 0) return null
    result.push({ id: id(), game, sides: [first, ...left.splice(other, 1)] })
  }
  return result
}
const opponents = (m: Match) =>
  m.sides.flatMap((side, i) =>
    m.sides.slice(i + 1).flatMap((other) => side.flatMap((a) => other.map((b) => [a, b].sort().join()))),
  )

// Each person plays each game once. Whoever repeats the gift to complete two pairs sits out
// another game, so that everyone plays the same number of times. Among many draws, keep the
// one that is most even and repeats the fewest opponents.
export function schedule(s: Room, games: string[], done: Match[] = []): Match[] {
  const team = roster(s)
  let best: Match[] = []
  let lowest = Infinity
  for (let i = 0; team.size && i < tries; i++) {
    const load = new Map([...team.keys()].map((id) => [id, s.plays?.[id] ?? 0]))
    const met = new Map<string, number>()
    const queue: Match[] = []
    let missing = 0
    for (const m of done) for (const key of opponents(m)) met.set(key, (met.get(key) ?? 0) + 1)
    const spared = new Set<string>()
    const spare = Math.random() < 0.8
    function rest() {
      for (const id of team.keys()) {
        const played = [...done, ...queue].filter((m) => m.sides.flat().includes(id)).map((m) => m.game)
        const repeated = played.length - new Set(played).size
        const open = shuffled(games.filter((g) => g !== 'gift' && !played.includes(g)))
        for (const game of open.slice(0, repeated)) spared.add(game + id)
      }
    }
    const order = shuffled(games).sort((a, b) => +(b === 'gift') - +(a === 'gift'))
    for (const [n, game] of order.entries()) {
      if (spare && n === (order[0] === 'gift' ? 1 : 0)) rest()
      const played = new Set(done.filter((m) => m.game === game).flatMap((m) => m.sides.flat()))
      const pending = [...team.keys()].filter((id) => !played.has(id) && !spared.has(game + id))
      const found = pending.length ? matches(game, pending, team, load) : []
      if (!found) missing++
      for (const m of found ?? []) {
        for (const id of m.sides.flat()) load.set(id, load.get(id)! + 1)
        for (const key of opponents(m)) met.set(key, (met.get(key) ?? 0) + 1)
        queue.push(m)
      }
    }
    const squares = (n: Iterable<number>) => [...n].reduce((sum, x) => sum + x * x, 0)
    const cost =
      missing * 1e6 +
      squares(load.values()) * 10 +
      squares(met.values()) +
      queue.filter((m) => m.sides.length > 2).length * 30
    if (cost < lowest) {
      lowest = cost
      best = queue
    }
  }
  return arrange(best, done)
}

// Rotate the games, avoid playing twice in a row and let nobody wait much longer than others.
function arrange(queue: Match[], done: Match[]) {
  const left = shuffled(queue)
  const result: Match[] = []
  const turns = new Map<string, number>()
  const total = (list: Match[], game: string) => list.filter((m) => m.game === game).length
  const count = (m: Match) => {
    for (const id of m.sides.flat()) turns.set(id, (turns.get(id) ?? 0) + 1)
  }
  done.forEach(count)
  let last = done.at(-1)
  while (left.length) {
    // A game with more than half of the matches left has to go now, or it would repeat at the end.
    const urgent = left.find((m) => total(left, m.game) * 2 > left.length)?.game
    const cost = (m: Match) => {
      const people = m.sides.flat()
      const resting = last?.sides.flat() ?? []
      return (
        (m.game === last?.game ? 1000 : 0) +
        (urgent && m.game !== urgent ? 100 : 0) +
        (total(result, m.game) / total(queue, m.game)) * 12 +
        people.filter((id) => resting.includes(id)).length * 6 +
        (people.reduce((sum, id) => sum + (turns.get(id) ?? 0), 0) / people.length) * 4
      )
    }
    const next = left.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    left.splice(left.indexOf(next), 1)
    result.push(next)
    count(next)
    last = next
  }
  return result
}

// How many times each person plays in a list of matches.
export function turns(s: Room, list: Match[]) {
  const count = new Map([...roster(s).keys()].map((id) => [id, 0]))
  for (const id of list.flatMap((m) => m.sides.flat()))
    if (count.has(id)) count.set(id, count.get(id)! + 1)
  return count
}

export const current = (s: Room) => s.program?.queue[0]

// A side is a person, someone playing for their team, or a pair made of two teams.
export function contenders(s: Room, m: Match) {
  return m.sides.map((who, i) => {
    const teams = s.teams.filter((t) => t.members.some((id) => who.includes(id)))
    const people = who.flatMap((id) => s.members.find((x) => x.id === id) ?? [])
    const single = who.length === 1 && teams.length === 1
    const pair: Team = {
      id: 'side-' + i,
      name: people.map((p) => p.name).join(' e '),
      color: ['#c34540', '#24735b', '#357bae'][i],
      members: who,
      points: 0,
    }
    return {
      id: String(i),
      teams,
      team: single ? teams[0] : pair,
      // The name already says who it is, except when a person plays for a team.
      players: single && !teams[0].solo ? who : [],
    }
  })
}
export const label = (s: Room, m: Match) =>
  m.sides
    .map((side) => side.map((id) => s.members.find((x) => x.id === id)?.name ?? '?').join(' e '))
    .join(' · ')
