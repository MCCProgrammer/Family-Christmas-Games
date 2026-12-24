export interface Member {
  id: string
  name: string
  avatar: string
  photo?: string
}
export interface Team {
  id: string
  name: string
  members: string[]
  points: number
  color: string
  photo?: string
  // Set when a person plays alone. The team then mirrors that member.
  solo?: Pick<Member, 'avatar' | 'photo'>
}
export interface Game {
  id: string
  name: string
  type: 'time-based' | 'points-only'
  description: string
  scoreMetric?: string
}
export interface GameHistory {
  gameId: string
  teamId: string
  // Everyone on that side. Pairs mix people from two teams.
  who: string[]
  points: number
  timestamp: number
  timeSpent?: number
  numericScore?: number
}
export type View = 'home' | 'setup' | 'teams' | 'games' | 'play' | 'scoreboard' | 'podium' | 'media'
export interface Match {
  id: string
  game: string
  // Member ids. Most games have one person per side.
  sides: string[][]
}
// The match being played is always the first in the queue.
export interface Duel {
  goAt?: number
  started: number | null
  elapsed: number
  // Keyed by the position of the side in the match.
  values: Record<string, number>
}
export interface Program {
  games: string[]
  lap: number
  queue: Match[]
  done: (Match & { at: number })[]
}
export interface Clip {
  id: string
  db: number
  peak: number
  game: string
}
export type Music = 'natal' | 'corrida' | 'off'
export interface Room {
  // Matches played tonight, by member.
  plays?: Record<string, number>
  podiumAt?: number
  music?: Music
  volume?: number
  members: Member[]
  teams: Team[]
  history: GameHistory[]
  view: View
  program?: Program
  duel?: Duel
  countdown?: boolean
  clips: Clip[]
  replay?: { id: string; at: number; slow?: boolean }
}
export type Action =
  | { type: 'view'; view: View }
  | { type: 'member'; name: string; avatar: string; photo?: string }
  | { type: 'memberPhoto'; id: string; photo?: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'team'; name: string; color: string }
  | { type: 'remove'; group: 'members' | 'teams'; id: string }
  | { type: 'assign'; team: string; member: string }
  | { type: 'photo'; team: string; photo?: string }
  | { type: 'now' | 'done' | 'deleteClip'; id: string }
  | { type: 'replay'; id: string; slow?: boolean }
  | { type: 'speed'; slow: boolean }
  | { type: 'music'; music: Music }
  | { type: 'volume'; volume: number }
  | { type: 'countdown'; on: boolean }
  | { type: 'begin'; games: string[] }
  | { type: 'advancePodium' | 'restart' | 'start' | 'later' | 'undo' }
  | { type: 'score'; id: string; value: number }
  | { type: 'step'; id: string; delta: number }
  | { type: 'shuffle' | 'pause' | 'save' | 'cancel' | 'reset' | 'closeReplay' }
export type Send = (action: Action) => void

// The TV tab that plays the sound.
export interface Speaker {
  audioReady?: boolean
  soundTest?: number
}
export type SpeakerCommand = { type: 'audioReady'; ready: boolean } | { type: 'testSound' }
