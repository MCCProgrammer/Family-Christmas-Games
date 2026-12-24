import type { Team } from './types'

// One timeline, in milliseconds since the podium opened, drives the screens and the score.
// Lower places come one by one. The last two are revealed together, otherwise announcing
// second place would give the winner away.
export const intro = 4000
export const drumroll = 5000
// Time to applaud third place before the lights go down for the final.
export const applause = 4000
export const showdown = 13000
// Lights and music stop just before the winner appears.
export const blackout = 700
export const closeUp = 8000

export function podiumSteps(teams: Team[]) {
  const sorted = [...teams].sort((a, b) => b.points - a.points)
  const place = (team: Team) => sorted.findIndex((t) => t.points === team.points) + 1
  const groups = [4, 3, 2, 1]
    .map((rank) => ({ rank, teams: sorted.filter((t) => Math.min(4, place(t)) === rank) }))
    .filter((step) => step.teams.length)
  const early = groups.filter((step) => step.rank > 2).length
  return groups.map((step, i) => ({
    ...step,
    at: intro + (step.rank > 2 ? (i + 1) * drumroll : early * drumroll + (early && applause) + showdown),
  }))
}
export type Step = ReturnType<typeof podiumSteps>[number]

// The spotlight jumps between the finalists on each beat, ever faster. It never changes
// more than about three times a second, to stay clear of flicker that can trigger seizures.
export const beats: number[] = []
for (let at = 400, gap = 950; at < showdown - 2600; gap = Math.max(340, gap * 0.92)) {
  beats.push(at)
  at += gap
}

const random = (i: number) => Math.abs(Math.sin(i * 91.17) * 43758.5453) % 1
export type Rocket = {
  at: number
  x: number
  y: number
  size: number
  hue: number
  shape: 'peony' | 'ring' | 'willow' | 'snowflake'
}
export const flight = 750
// Opening salvo, steady display, grand finale and then an occasional rocket until the room moves on.
export const finale = 30000
const shapes = ['peony', 'willow', 'ring', 'peony', 'snowflake'] as const
function rocket(i: number, at: number, big = false): Rocket {
  const side = i % 2 ? 0.7 + random(i) * 0.25 : 0.05 + random(i) * 0.25
  return {
    at,
    // Leave the middle clear for the winner, except in the finale.
    x: big ? 0.08 + random(i) * 0.84 : side,
    y: 0.12 + random(i + 500) * 0.38,
    size: (big ? 0.3 : 0.2) + random(i + 900) * 0.12,
    hue: i,
    shape: shapes[i % shapes.length],
  }
}
export const rockets: Rocket[] = [
  ...Array.from({ length: 6 }, (_, i) => rocket(i, i * 130 - flight + 150)),
  ...Array.from({ length: 24 }, (_, i) => rocket(i + 6, 1700 + i * 880 + random(i) * 300)),
  ...Array.from({ length: 16 }, (_, i) => rocket(i + 30, 23800 + i * 260, true)),
]
export const laterRocket = (i: number) => rocket(i + 46, finale + 1500 + i * 2300)
