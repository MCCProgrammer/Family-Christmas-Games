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
  type: 'time-based' | 'points-only' | 'mixed'
  description: string
  scoreMetric?: string
  art?: string
}
export interface GameHistory {
  gameId: string
  teamId: string
  points: number
  timestamp: number
  timeSpent?: number
  numericScore?: number
}
export type View = 'home' | 'setup' | 'teams' | 'games' | 'play' | 'scoreboard' | 'podium' | 'media'
export interface Duel {
  goAt?: number
  players?: Record<string, string[]>
  teams: string[]
  started: number | null
  elapsed: number
  values: Record<string, number>
}
export interface Round {
  // Players per team in each duel. Unset means the whole team plays.
  size?: 1 | 2
  countdown?: boolean
  turns?: Record<string, number>
  played?: Record<string, number>
  game: string
  // People drawn at once when everyone plays alone. Zero means everybody.
  seats?: number
  picked?: string[]
  lineup?: Record<string, string[]>
  drawnAt?: number
  best: Record<string, number>
  duel?: Duel
}
export interface Clip {
  at?: number
  camera?: number
  name?: string
  audio?: boolean
  id: string
  db: number
  peak: number
  game: string
}
export type Music = 'natal' | 'corrida' | 'off'
export interface Room {
  // Duels played tonight, by member and by team.
  plays?: Record<string, number>
  catalog?: number
  podiumAt?: number
  music?: Music
  volume?: number
  members: Member[]
  teams: Team[]
  games: Game[]
  history: GameHistory[]
  view: View
  round?: Round
  clips: Clip[]
  replay?: { id: string; at: number; slow?: boolean; finish?: number }
  cheer?: { team: string; at: number }
}
export type Action =
  | { type: 'view'; view: View }
  | { type: 'member'; name: string; avatar: string; photo?: string }
  | { type: 'memberPhoto'; id: string; photo?: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'team'; name: string; color: string }
  | { type: 'game'; game: Omit<Game, 'id'> }
  | { type: 'remove'; group: 'members' | 'games' | 'teams'; id: string }
  | { type: 'assign'; team: string; member: string }
  | { type: 'photo'; team: string; photo?: string }
  | { type: 'select' | 'pick' | 'cheer' | 'done' | 'deleteClip'; id: string }
  | { type: 'replay'; id: string; slow?: boolean }
  | { type: 'speed'; slow: boolean }
  | { type: 'music'; music: Music }
  | { type: 'volume'; volume: number }
  | { type: 'countdown'; on: boolean }
  | { type: 'size'; size?: 1 | 2 }
  | { type: 'seats'; seats: number }
  | { type: 'advancePodium' | 'restart' | 'autoPair' | 'draw' }
  | { type: 'award'; podium?: boolean }
  | { type: 'start'; teams: string[] }
  | { type: 'score'; id: string; value: number }
  | { type: 'step'; id: string; delta: number }
  | { type: 'shuffle' | 'pause' | 'save' | 'cancel' | 'discard' | 'reset' | 'closeReplay' }
export type Send = (action: Action) => void

export type Layout = 'invite' | 'off' | 'grid' | 'pair' | 'rotate' | 'split' | 'single'
export type Camera = { id: number; name: string; ready: boolean; audio: boolean }
export interface Studio {
  cameras: Camera[]
  layout: Layout
  focus: number
  auto: boolean
  autoFinish: boolean
  preparing?: boolean
  screen: boolean
  audioReady?: boolean
  soundTest?: number
  saving?: number
  notice?: string
  shot?: { camera: number; team: string; at: number }
}
export const emptyStudio: Studio = {
  cameras: [],
  layout: 'off',
  focus: 0,
  auto: false,
  autoFinish: true,
  screen: false,
}
export type Signal = { type: 'signal'; id: number; description: RTCSessionDescriptionInit }
export type StudioCommand =
  | { type: 'layout'; layout: Layout; focus?: number }
  | { type: 'auto' | 'autoFinish'; on: boolean }
  | { type: 'audioReady'; ready: boolean }
  | { type: 'testSound' }
  | { type: 'capture' }
  | { type: 'takePhoto'; camera: number; team: string }
  | { type: 'release'; id: number }
  | { type: 'register'; name: string; audio: boolean }
  | { type: 'leaveCamera' | 'loud' }
  | { type: 'retry' | 'ready'; id: number }
  | Signal
export type StudioEvent =
  | Signal
  | { type: 'source'; id: number }
  | { type: 'offline' | 'released' }
  | { type: 'saveAngle'; at: number; ticket: string; id: number }
  | { type: 'error'; message: string }
